import type {
  IStorageAdapter,
  StorageEntry,
  StorageManagerConfig,
  ErrorPolicy,
  QuotaStatus,
  MigrationDef,
  SetOptions,
} from './types.js';
import { createDefaultAdapter, MemoryAdapter } from './adapters/index.js';
import { VersioningManager } from './versioning.js';
import { QuotaManager } from './quota.js';

/**
 * 存储管理器
 *
 * 基于 IStorageAdapter 提供：
 * - 命名空间隔离（key 前缀）
 * - JSON 序列化/反序列化 + 类型安全泛型 API
 * - TTL 过期管理（懒清理 + 主动扫描）
 * - 批量操作（setMany/getMany/removeMany）
 * - 数据版本迁移
 * - 容量管理与淘汰策略
 * - 可配置错误处理
 */
export class StorageManager {
  private adapter: IStorageAdapter;
  private readonly namespace: string;
  private errorPolicy: ErrorPolicy;
  private readonly versioning = new VersioningManager();
  private readonly quota: QuotaManager | null;

  constructor(config: StorageManagerConfig) {
    this.namespace = config.namespace;
    this.adapter = config.adapter ?? createDefaultAdapter();
    this.errorPolicy = config.errorPolicy ?? 'throw';

    if (config.quota && config.quota.maxSize && config.quota.maxSize > 0) {
      this.quota = new QuotaManager(config.quota);
      this.recalculateUsage();
    } else {
      this.quota = null;
    }
  }

  // ─── 基础读写 ──────────────────────────────────────────

  /**
   * 写入数据
   * @returns errorPolicy 为 'silent' 时，成功返回 true，失败返回 false；其他策略返回 true 或抛异常
   */
  set<T>(key: string, value: T, options?: SetOptions): boolean {
    const fullKey = this.prefixKey(key);
    const entry: StorageEntry<T> = {
      v: value,
      ts: Date.now(),
    };

    // TTL
    if (options?.ttl !== undefined && options.ttl > 0) {
      entry.exp = Date.now() + options.ttl;
    }

    // 版本号
    const targetVersion = this.versioning.getTargetVersion(key);
    if (targetVersion > 0) {
      entry.ver = targetVersion;
    }

    // 容量管理
    if (this.quota?.enabled) {
      // 先不带 sz 序列化一次，估算大小后设置 sz，再做最终序列化
      // sz 字段本身占用的额外空间很小（几个字节），不会导致显著偏差
      const preliminarySerialized = JSON.stringify(entry);
      const estimatedSize = this.quota.estimateSize(preliminarySerialized);
      entry.sz = estimatedSize;

      const oldSize = this.getEntrySize(fullKey);
      const sizeDelta = estimatedSize - oldSize;

      if (this.quota.shouldEvict(sizeDelta)) {
        this.quota.evict(this.adapter, this.namespace, fullKey, sizeDelta);
      }

      // 最终序列化（含 sz 字段）
      const finalSerialized = JSON.stringify(entry);
      return this.writeWithErrorHandling(fullKey, finalSerialized, estimatedSize, oldSize);
    }

    const serialized = JSON.stringify(entry);
    return this.writeWithErrorHandling(fullKey, serialized, 0, 0);
  }

  /**
   * 读取数据
   */
  get<T>(key: string): T | null {
    const fullKey = this.prefixKey(key);
    const raw = this.adapter.getItem(fullKey);
    if (raw === null) return null;

    let entry: StorageEntry<T>;
    try {
      entry = JSON.parse(raw);
    } catch {
      // 损坏数据
      return null;
    }

    // 检查是否有 v 字段（防止非 StorageEntry 格式的数据）
    if (entry === null || typeof entry !== 'object' || !('v' in entry)) {
      return null;
    }

    // TTL 检查
    if (entry.exp !== undefined && Date.now() > entry.exp) {
      this.removeInternal(fullKey, entry.sz);
      return null;
    }

    // 版本迁移
    const currentVersion = entry.ver ?? 0;
    const targetVersion = this.versioning.getTargetVersion(key);

    if (targetVersion > 0 && currentVersion < targetVersion) {
      const result = this.versioning.migrate(key, entry.v, currentVersion);
      if (result === null) {
        // 迁移失败，不修改原始数据，返回 null
        return null;
      }

      // 迁移成功，写回
      entry.v = result.data as T;
      entry.ver = result.version;
      entry.ts = Date.now();

      const serialized = JSON.stringify(entry);
      if (this.quota?.enabled) {
        const oldSize = entry.sz ?? 0;
        const newSize = this.quota.estimateSize(serialized);
        entry.sz = newSize;
        this.quota.trackRemove(oldSize);
        this.quota.trackAdd(newSize);
      }

      try {
        this.adapter.setItem(fullKey, JSON.stringify(entry));
      } catch {
        // 写回失败不影响返回迁移结果
      }

      return result.data as T;
    }

    return entry.v;
  }

  /**
   * 删除指定 key
   */
  remove(key: string): void {
    const fullKey = this.prefixKey(key);
    const oldSize = this.getEntrySize(fullKey);
    this.removeInternal(fullKey, oldSize);
  }

  /**
   * 检查 key 是否存在且未过期
   */
  has(key: string): boolean {
    const fullKey = this.prefixKey(key);
    const raw = this.adapter.getItem(fullKey);
    if (raw === null) return false;

    try {
      const entry = JSON.parse(raw) as StorageEntry;
      if (entry.exp !== undefined && Date.now() > entry.exp) {
        this.removeInternal(fullKey, entry.sz);
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 获取当前命名空间下所有未过期的 key（不含前缀）
   */
  keys(): string[] {
    const prefix = this.prefixKey('');
    const now = Date.now();
    return this.adapter
      .keys()
      .filter((k) => {
        if (!k.startsWith(prefix)) return false;
        // 过滤掉已过期的条目
        try {
          const raw = this.adapter.getItem(k);
          if (raw === null) return false;
          const entry = JSON.parse(raw) as StorageEntry;
          if (entry.exp !== undefined && now > entry.exp) {
            this.removeInternal(k, entry.sz);
            return false;
          }
          return true;
        } catch {
          return false;
        }
      })
      .map((k) => k.slice(prefix.length));
  }

  /**
   * 清除当前命名空间下所有 key
   */
  clear(): void {
    const prefix = this.prefixKey('');
    const keysToRemove = this.adapter.keys().filter((k) => k.startsWith(prefix));

    for (const key of keysToRemove) {
      const oldSize = this.getEntrySize(key);
      try {
        this.adapter.removeItem(key);
        if (this.quota?.enabled && oldSize > 0) {
          this.quota.trackRemove(oldSize);
        }
      } catch (err) {
        this.handleWriteError(err, undefined, undefined);
      }
    }
  }

  // ─── 批量操作 ──────────────────────────────────────────

  /**
   * 批量写入，全有全无语义
   */
  setMany<T>(entries: Array<{ key: string; value: T; ttl?: number }>): boolean {
    // 记录原始适配器，用于回滚（fallback 策略可能中途切换 adapter）
    const originalAdapter = this.adapter;
    // 先记录所有旧值用于回滚
    const rollback: Array<{ fullKey: string; oldValue: string | null; oldSize: number }> = [];

    try {
      for (const entry of entries) {
        const fullKey = this.prefixKey(entry.key);
        const oldValue = this.adapter.getItem(fullKey);
        const oldSize = this.getEntrySize(fullKey);
        rollback.push({ fullKey, oldValue, oldSize });
      }

      // 逐条写入
      for (let i = 0; i < entries.length; i++) {
        const success = this.set(entries[i].key, entries[i].value, { ttl: entries[i].ttl });
        if (!success && this.errorPolicy === 'silent') {
          throw new Error('setMany: silent write failure triggers rollback');
        }
      }

      return true;
    } catch (err) {
      // 回滚：恢复到原始适配器
      this.adapter = originalAdapter;

      for (const item of rollback) {
        try {
          if (item.oldValue === null) {
            this.adapter.removeItem(item.fullKey);
          } else {
            this.adapter.setItem(item.fullKey, item.oldValue);
          }
        } catch {
          // 回滚失败，记录警告但继续
          console.warn(`[Storage] Rollback failed for key: ${item.fullKey}`);
        }
      }

      // 重新计算容量
      if (this.quota?.enabled) {
        this.recalculateUsage();
      }

      if (this.errorPolicy === 'throw') {
        throw err;
      }
      return false;
    }
  }

  /**
   * 批量读取
   */
  getMany<T>(keys: string[]): Map<string, T | null> {
    const result = new Map<string, T | null>();
    for (const key of keys) {
      result.set(key, this.get<T>(key));
    }
    return result;
  }

  /**
   * 批量删除
   */
  removeMany(keys: string[]): void {
    for (const key of keys) {
      this.remove(key);
    }
  }

  // ─── TTL 清理 ──────────────────────────────────────────

  /**
   * 主动清理当前命名空间下所有过期条目
   */
  cleanup(): void {
    const prefix = this.prefixKey('');
    const allKeys = this.adapter.keys().filter((k) => k.startsWith(prefix));
    const now = Date.now();

    for (const key of allKeys) {
      try {
        const raw = this.adapter.getItem(key);
        if (raw === null) continue;

        const entry = JSON.parse(raw) as StorageEntry;
        if (entry.exp !== undefined && now > entry.exp) {
          this.removeInternal(key, entry.sz);
        }
      } catch {
        // 无法解析的条目跳过
      }
    }
  }

  // ─── 版本迁移 ──────────────────────────────────────────

  /**
   * 注册数据版本迁移函数
   */
  registerMigration<TFrom = any, TTo = any>(key: string, migration: MigrationDef<TFrom, TTo>): void {
    this.versioning.registerMigration(key, migration);
  }

  // ─── 容量管理 ──────────────────────────────────────────

  /**
   * 获取容量状态
   */
  getQuotaStatus(): QuotaStatus {
    if (!this.quota) {
      return { enabled: false, currentSize: 0, maxSize: 0, usage: 0 };
    }
    return this.quota.getQuotaStatus();
  }

  // ─── 内部方法 ──────────────────────────────────────────

  // 使用 ":" 作为命名空间分隔符。调用方应避免在 namespace 和 key 中包含 ":"，
  // 否则可能产生前缀冲突（如 namespace="a" key=":b" 与 namespace="a:" key="b"）。
  private prefixKey(key: string): string {
    return `${this.namespace}:${key}`;
  }

  private removeInternal(fullKey: string, size?: number): void {
    this.adapter.removeItem(fullKey);
    if (this.quota?.enabled && size && size > 0) {
      this.quota.trackRemove(size);
    }
  }

  private getEntrySize(fullKey: string): number {
    if (!this.quota?.enabled) return 0;

    const raw = this.adapter.getItem(fullKey);
    if (raw === null) return 0;

    try {
      const entry = JSON.parse(raw) as StorageEntry;
      return entry.sz ?? this.quota.estimateSize(raw);
    } catch {
      return 0;
    }
  }

  /**
   * 重新计算当前命名空间的已用空间
   */
  private recalculateUsage(): void {
    if (!this.quota) return;

    const prefix = this.prefixKey('');
    const allKeys = this.adapter.keys().filter((k) => k.startsWith(prefix));
    let total = 0;

    for (const key of allKeys) {
      const raw = this.adapter.getItem(key);
      if (raw === null) continue;
      try {
        const entry = JSON.parse(raw) as StorageEntry;
        total += entry.sz ?? this.quota.estimateSize(raw);
      } catch {
        total += this.quota.estimateSize(raw!);
      }
    }

    this.quota.setCurrentSize(total);
  }

  /**
   * 带错误处理的写入操作
   */
  private writeWithErrorHandling(
    fullKey: string,
    serialized: string,
    newSize: number,
    oldSize: number,
  ): boolean {
    try {
      this.adapter.setItem(fullKey, serialized);
      if (this.quota?.enabled) {
        if (oldSize > 0) this.quota.trackRemove(oldSize);
        if (newSize > 0) this.quota.trackAdd(newSize);
      }
      return true;
    } catch (err) {
      const result = this.handleWriteError(err, fullKey, serialized);
      if (result && this.quota?.enabled) {
        if (oldSize > 0) this.quota.trackRemove(oldSize);
        if (newSize > 0) this.quota.trackAdd(newSize);
      }
      return result;
    }
  }

  /**
   * 错误处理策略分发
   */
  private handleWriteError(err: unknown, retryKey?: string, retryValue?: string): boolean {
    switch (this.errorPolicy) {
      case 'silent':
        return false;
      case 'fallback':
        this.adapter = new MemoryAdapter();
        // 切换到 MemoryAdapter 后重试当前写入
        if (retryKey !== undefined && retryValue !== undefined) {
          try {
            this.adapter.setItem(retryKey, retryValue);
            return true;
          } catch {
            return false;
          }
        }
        return false;
      case 'throw':
      default:
        throw err;
    }
  }
}
