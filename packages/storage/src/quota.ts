import type { IStorageAdapter, QuotaConfig, QuotaStatus, StorageEntry } from './types.js';

const DEFAULT_HIGH_WATER_MARK = 0.9;
const DEFAULT_EVICTION_POLICY = 'lru' as const;

/**
 * 容量管理器
 * 跟踪已用空间，按策略执行淘汰
 */
export class QuotaManager {
  private config: QuotaConfig;
  private currentSize = 0;

  constructor(config: Partial<QuotaConfig>) {
    this.config = {
      maxSize: config.maxSize ?? 0,
      highWaterMark: config.highWaterMark ?? DEFAULT_HIGH_WATER_MARK,
      evictionPolicy: config.evictionPolicy ?? DEFAULT_EVICTION_POLICY,
    };
  }

  get enabled(): boolean {
    return this.config.maxSize > 0;
  }

  /**
   * 估算 StorageEntry 序列化后的字节大小（UTF-16）
   */
  estimateSize(serialized: string): number {
    return serialized.length * 2;
  }

  trackAdd(size: number): void {
    this.currentSize += size;
  }

  trackRemove(size: number): void {
    this.currentSize = Math.max(0, this.currentSize - size);
  }

  getCurrentSize(): number {
    return this.currentSize;
  }

  setCurrentSize(size: number): void {
    this.currentSize = size;
  }

  /**
   * 判断写入 newEntrySize 字节后是否超过高水位线
   */
  shouldEvict(newEntrySize: number): boolean {
    if (!this.enabled) return false;
    return (this.currentSize + newEntrySize) > (this.config.maxSize * this.config.highWaterMark);
  }

  /**
   * 按淘汰策略执行淘汰
   * @param adapter 底层存储适配器
   * @param namespace 当前命名空间
   * @param excludeKey 排除的 key（正在写入的 key，含命名空间前缀）
   * @param targetFreeSize 需要释放的空间（字节）
   */
  evict(
    adapter: IStorageAdapter,
    namespace: string,
    excludeKey: string,
    targetFreeSize: number,
  ): void {
    const prefix = `${namespace}:`;
    const allKeys = adapter.keys().filter((k) => k.startsWith(prefix) && k !== excludeKey);

    // 收集所有候选条目信息
    const candidates: Array<{
      key: string;
      entry: StorageEntry;
      size: number;
    }> = [];

    for (const key of allKeys) {
      try {
        const raw = adapter.getItem(key);
        if (raw === null) continue;
        const entry = JSON.parse(raw) as StorageEntry;
        candidates.push({ key, entry, size: entry.sz ?? this.estimateSize(raw) });
      } catch {
        // 无法解析的条目跳过
      }
    }

    const threshold = this.config.maxSize * this.config.highWaterMark;
    let freedSize = 0;
    const neededFree = (this.currentSize + targetFreeSize) - threshold;
    if (neededFree <= 0) return;

    if (this.config.evictionPolicy === 'ttl-first') {
      freedSize = this.evictTtlFirst(adapter, candidates, neededFree);
    } else {
      freedSize = this.evictLru(adapter, candidates, neededFree);
    }

    // 最终兜底：如果释放不够，不再做额外操作
    void freedSize;
  }

  private evictLru(
    adapter: IStorageAdapter,
    candidates: Array<{ key: string; entry: StorageEntry; size: number }>,
    neededFree: number,
  ): number {
    // 按写入时间戳从旧到新排序
    const sorted = [...candidates].sort((a, b) => a.entry.ts - b.entry.ts);
    return this.removeUntilFreed(adapter, sorted, neededFree);
  }

  private evictTtlFirst(
    adapter: IStorageAdapter,
    candidates: Array<{ key: string; entry: StorageEntry; size: number }>,
    neededFree: number,
  ): number {
    const now = Date.now();
    let freed = 0;

    // 第一阶段：删除已过期条目
    const expired = candidates.filter((c) => c.entry.exp !== undefined && c.entry.exp < now);
    freed += this.removeUntilFreed(adapter, expired, neededFree);
    if (freed >= neededFree) return freed;

    // 第二阶段：按 TTL 剩余时间从少到多淘汰有 TTL 的条目
    const remaining = neededFree - freed;
    const withTtl = candidates
      .filter((c) => c.entry.exp !== undefined && c.entry.exp >= now)
      .sort((a, b) => a.entry.exp! - b.entry.exp!);
    freed += this.removeUntilFreed(adapter, withTtl, remaining);
    if (freed >= neededFree) return freed;

    // 第三阶段：回退到 LRU 删除无 TTL 的条目
    const remaining2 = neededFree - freed;
    const noTtl = candidates
      .filter((c) => c.entry.exp === undefined)
      .sort((a, b) => a.entry.ts - b.entry.ts);
    freed += this.removeUntilFreed(adapter, noTtl, remaining2);

    return freed;
  }

  private removeUntilFreed(
    adapter: IStorageAdapter,
    candidates: Array<{ key: string; entry: StorageEntry; size: number }>,
    neededFree: number,
  ): number {
    let freed = 0;
    for (const candidate of candidates) {
      if (freed >= neededFree) break;
      adapter.removeItem(candidate.key);
      this.trackRemove(candidate.size);
      freed += candidate.size;
    }
    return freed;
  }

  getQuotaStatus(): QuotaStatus {
    if (!this.enabled) {
      return { enabled: false, currentSize: 0, maxSize: 0, usage: 0 };
    }
    return {
      enabled: true,
      currentSize: this.currentSize,
      maxSize: this.config.maxSize,
      usage: this.config.maxSize > 0 ? this.currentSize / this.config.maxSize : 0,
    };
  }
}
