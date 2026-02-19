// ─── 存储适配器接口 ──────────────────────────────────────

/**
 * 底层存储适配器接口
 * 与 Web Storage API 对齐，所有方法均为同步
 */
export interface IStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
  keys(): string[];
  /** 可选：返回存储空间使用信息（字节） */
  getStorageInfo?(): { currentSize: number; limitSize: number };
}

// ─── 存储条目包装 ──────────────────────────────────────────

/**
 * 存储条目包装结构
 * 所有通过 StorageManager 写入的值都封装在此结构中
 */
export interface StorageEntry<T = unknown> {
  /** 业务值 */
  v: T;
  /** 数据版本号 */
  ver?: number;
  /** 过期时间戳（毫秒） */
  exp?: number;
  /** 写入时间戳（毫秒） */
  ts: number;
  /** 序列化后估算字节大小 */
  sz?: number;
}

// ─── 错误处理策略 ──────────────────────────────────────────

/**
 * 写入失败时的错误处理策略
 * - throw: 抛出异常（默认）
 * - silent: 静默忽略，set() 返回 false
 * - fallback: 自动切换到 MemoryAdapter 并重试
 */
export type ErrorPolicy = 'throw' | 'silent' | 'fallback';

// ─── 容量管理配置 ──────────────────────────────────────────

export interface QuotaConfig {
  /** 容量上限（字节），0 表示不限制 */
  maxSize: number;
  /** 高水位线比例（0-1），默认 0.9 */
  highWaterMark: number;
  /** 淘汰策略 */
  evictionPolicy: 'lru' | 'ttl-first';
}

export interface QuotaStatus {
  /** 容量管理是否启用 */
  enabled: boolean;
  /** 当前已用空间（字节） */
  currentSize: number;
  /** 容量上限（字节） */
  maxSize: number;
  /** 使用率（0-1） */
  usage: number;
}

// ─── 版本迁移定义 ──────────────────────────────────────────

export interface MigrationDef<TFrom = any, TTo = any> {
  /** 源版本 */
  fromVersion: number;
  /** 目标版本（必须等于 fromVersion + 1） */
  toVersion: number;
  /** 迁移转换函数 */
  migrate: (oldData: TFrom) => TTo;
}

// ─── StorageManager 配置 ──────────────────────────────────

export interface StorageManagerConfig {
  /** 命名空间，用于 key 前缀隔离 */
  namespace: string;
  /** 存储适配器，不传则自动检测平台 */
  adapter?: IStorageAdapter;
  /** 错误处理策略，默认 'throw' */
  errorPolicy?: ErrorPolicy;
  /** 容量管理配置，不传则禁用 */
  quota?: Partial<QuotaConfig>;
}

// ─── set 操作选项 ──────────────────────────────────────────

export interface SetOptions {
  /** TTL 过期时间（毫秒） */
  ttl?: number;
}
