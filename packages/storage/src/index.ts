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
} from './types.js';

// Adapters
export { WebAdapter, WxAdapter, MemoryAdapter, createDefaultAdapter } from './adapters/index.js';

// Core
export { StorageManager } from './storage-manager.js';

// Internal (for advanced use)
export { VersioningManager } from './versioning.js';
export { QuotaManager } from './quota.js';
