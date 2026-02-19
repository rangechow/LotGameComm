// Types
export type {
  IStorageAdapter,
  StorageEntry,
  StorageManagerConfig,
  QuotaConfig,
  QuotaStatus,
  MigrationDef,
  ErrorPolicy,
  SetOptions,
} from './types';

// Adapters
export { WebAdapter, WxAdapter, MemoryAdapter, createDefaultAdapter } from './adapters';

// Core
export { StorageManager } from './storage-manager';

// Internal (for advanced use)
export { VersioningManager } from './versioning';
export { QuotaManager } from './quota';
