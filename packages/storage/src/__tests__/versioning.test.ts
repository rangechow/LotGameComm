import { describe, it, expect, beforeEach } from 'vitest';
import { VersioningManager } from '../versioning';
import { StorageManager } from '../storage-manager';
import { MemoryAdapter } from '../adapters/memory-adapter';

describe('VersioningManager — unit tests', () => {
  let vm: VersioningManager;

  beforeEach(() => {
    vm = new VersioningManager();
  });

  // ─── Registration validation ───────────────────────────

  it('should accept a valid sequential migration (fromVersion + 1 === toVersion)', () => {
    expect(() => {
      vm.registerMigration('settings', {
        fromVersion: 1,
        toVersion: 2,
        migrate: (data: any) => data,
      });
    }).not.toThrow();
  });

  it('should reject non-sequential migration (toVersion !== fromVersion + 1)', () => {
    expect(() => {
      vm.registerMigration('settings', {
        fromVersion: 1,
        toVersion: 3,
        migrate: (data: any) => data,
      });
    }).toThrow(/must be sequential/);
  });

  it('should reject duplicate fromVersion registration for the same key', () => {
    vm.registerMigration('settings', {
      fromVersion: 1,
      toVersion: 2,
      migrate: (data: any) => data,
    });

    expect(() => {
      vm.registerMigration('settings', {
        fromVersion: 1,
        toVersion: 2,
        migrate: (data: any) => ({ ...data, extra: true }),
      });
    }).toThrow(/already registered/);
  });

  it('should allow the same fromVersion for different keys', () => {
    vm.registerMigration('keyA', {
      fromVersion: 0,
      toVersion: 1,
      migrate: (data: any) => data,
    });

    expect(() => {
      vm.registerMigration('keyB', {
        fromVersion: 0,
        toVersion: 1,
        migrate: (data: any) => data,
      });
    }).not.toThrow();
  });

  // ─── getTargetVersion ──────────────────────────────────

  it('should return -1 when no migrations are registered for a key', () => {
    expect(vm.getTargetVersion('unknown')).toBe(-1);
  });

  it('should return the highest toVersion for a key', () => {
    vm.registerMigration('settings', { fromVersion: 0, toVersion: 1, migrate: (d: any) => d });
    vm.registerMigration('settings', { fromVersion: 1, toVersion: 2, migrate: (d: any) => d });
    vm.registerMigration('settings', { fromVersion: 2, toVersion: 3, migrate: (d: any) => d });
    expect(vm.getTargetVersion('settings')).toBe(3);
  });

  // ─── hasMigrations ─────────────────────────────────────

  it('should return false when no migrations are registered', () => {
    expect(vm.hasMigrations('unknown')).toBe(false);
  });

  it('should return true after registering a migration', () => {
    vm.registerMigration('key', { fromVersion: 0, toVersion: 1, migrate: (d: any) => d });
    expect(vm.hasMigrations('key')).toBe(true);
  });

  // ─── Single migration ─────────────────────────────────

  it('should migrate data from v1 to v2', () => {
    vm.registerMigration('settings', {
      fromVersion: 1,
      toVersion: 2,
      migrate: (data: { name: string }) => ({ ...data, theme: 'dark' }),
    });

    const result = vm.migrate('settings', { name: 'test' }, 1);

    expect(result).not.toBeNull();
    expect(result!.version).toBe(2);
    expect(result!.data).toEqual({ name: 'test', theme: 'dark' });
  });

  // ─── Chain migration v1 → v3 ──────────────────────────

  it('should chain-migrate from v1 through v2 to v3', () => {
    vm.registerMigration('settings', {
      fromVersion: 1,
      toVersion: 2,
      migrate: (data: { name: string }) => ({ ...data, theme: 'light' }),
    });
    vm.registerMigration('settings', {
      fromVersion: 2,
      toVersion: 3,
      migrate: (data: { name: string; theme: string }) => ({ ...data, lang: 'en' }),
    });

    const result = vm.migrate('settings', { name: 'user' }, 1);

    expect(result).not.toBeNull();
    expect(result!.version).toBe(3);
    expect(result!.data).toEqual({ name: 'user', theme: 'light', lang: 'en' });
  });

  // ─── No migration needed ──────────────────────────────

  it('should return null when data is already at target version', () => {
    vm.registerMigration('settings', { fromVersion: 1, toVersion: 2, migrate: (d: any) => d });
    const result = vm.migrate('settings', { name: 'current' }, 2);
    expect(result).toBeNull();
  });

  it('should return null when data version exceeds target', () => {
    vm.registerMigration('settings', { fromVersion: 1, toVersion: 2, migrate: (d: any) => d });
    const result = vm.migrate('settings', { name: 'future' }, 5);
    expect(result).toBeNull();
  });

  // ─── Migration failure returns null ────────────────────

  it('should return null when migration function throws', () => {
    vm.registerMigration('settings', {
      fromVersion: 1,
      toVersion: 2,
      migrate: () => {
        throw new Error('migration error');
      },
    });

    const result = vm.migrate('settings', { name: 'test' }, 1);
    expect(result).toBeNull();
  });

  it('should return null when migration chain is broken (missing intermediate version)', () => {
    vm.registerMigration('settings', { fromVersion: 1, toVersion: 2, migrate: (d: any) => d });
    // Missing v2 → v3
    vm.registerMigration('settings', {
      fromVersion: 3,
      toVersion: 4,
      migrate: (d: any) => d,
    });

    const result = vm.migrate('settings', { name: 'test' }, 1);
    // Target is v4, but chain breaks at v2 (no v2 -> v3)
    expect(result).toBeNull();
  });

  it('should return null when no migrations are registered for the key', () => {
    const result = vm.migrate('unknown', { data: 'test' }, 0);
    expect(result).toBeNull();
  });
});

describe('StorageManager — versioning integration', () => {
  let adapter: MemoryAdapter;
  let storage: StorageManager;

  beforeEach(() => {
    adapter = new MemoryAdapter();
    storage = new StorageManager({ namespace: 'ver', adapter });
  });

  // ─── Legacy data (no ver field) treated as v0 ─────────

  it('should treat data without ver field as version 0 and migrate if v0 migration exists', () => {
    // Write legacy data directly (no ver field)
    const legacyEntry = JSON.stringify({ v: { name: 'legacy' }, ts: Date.now() });
    adapter.setItem('ver:settings', legacyEntry);

    // Register v0 -> v1 migration
    storage.registerMigration('settings', {
      fromVersion: 0,
      toVersion: 1,
      migrate: (data: { name: string }) => ({ ...data, version: 'migrated' }),
    });

    const result = storage.get<{ name: string; version: string }>('settings');
    expect(result).not.toBeNull();
    expect(result!.name).toBe('legacy');
    expect(result!.version).toBe('migrated');
  });

  it('should return data as-is when no ver field and no migrations registered', () => {
    const legacyEntry = JSON.stringify({ v: 'hello', ts: Date.now() });
    adapter.setItem('ver:greeting', legacyEntry);

    expect(storage.get<string>('greeting')).toBe('hello');
  });

  // ─── Auto-migrate on read and write back ───────────────

  it('should auto-migrate stale data and write back the new version', () => {
    // Write v1 data
    const v1Entry = JSON.stringify({ v: { name: 'old' }, ver: 1, ts: Date.now() });
    adapter.setItem('ver:settings', v1Entry);

    // Register v1 -> v2 migration
    storage.registerMigration('settings', {
      fromVersion: 1,
      toVersion: 2,
      migrate: (data: { name: string }) => ({ ...data, upgraded: true }),
    });

    // Read triggers migration
    const result = storage.get<{ name: string; upgraded: boolean }>('settings');
    expect(result).toEqual({ name: 'old', upgraded: true });

    // Verify write-back updated the version in storage
    const raw = adapter.getItem('ver:settings');
    const entry = JSON.parse(raw!);
    expect(entry.ver).toBe(2);
    expect(entry.v).toEqual({ name: 'old', upgraded: true });
  });

  it('should chain-migrate from v1 to v3 on read', () => {
    const v1Entry = JSON.stringify({ v: { name: 'start' }, ver: 1, ts: Date.now() });
    adapter.setItem('ver:config', v1Entry);

    storage.registerMigration('config', {
      fromVersion: 1,
      toVersion: 2,
      migrate: (data: { name: string }) => ({ ...data, step: 2 }),
    });
    storage.registerMigration('config', {
      fromVersion: 2,
      toVersion: 3,
      migrate: (data: { name: string; step: number }) => ({ ...data, step: 3, final: true }),
    });

    const result = storage.get<{ name: string; step: number; final: boolean }>('config');
    expect(result).toEqual({ name: 'start', step: 3, final: true });

    // Verify persisted version
    const raw = adapter.getItem('ver:config');
    const entry = JSON.parse(raw!);
    expect(entry.ver).toBe(3);
  });

  // ─── Migration failure returns null, preserves original ─

  it('should return null when migration function throws and preserve original data', () => {
    const originalEntry = JSON.stringify({ v: { name: 'preserved' }, ver: 1, ts: Date.now() });
    adapter.setItem('ver:settings', originalEntry);

    storage.registerMigration('settings', {
      fromVersion: 1,
      toVersion: 2,
      migrate: () => {
        throw new Error('migration crash');
      },
    });

    const result = storage.get('settings');
    expect(result).toBeNull();

    // Original data should still be in storage
    const raw = adapter.getItem('ver:settings');
    const entry = JSON.parse(raw!);
    expect(entry.ver).toBe(1);
    expect(entry.v).toEqual({ name: 'preserved' });
  });

  // ─── set writes target version ─────────────────────────

  it('should write the target version in the ver field when migrations are registered', () => {
    storage.registerMigration('settings', {
      fromVersion: 0,
      toVersion: 1,
      migrate: (d: any) => d,
    });
    storage.registerMigration('settings', {
      fromVersion: 1,
      toVersion: 2,
      migrate: (d: any) => d,
    });

    storage.set('settings', { data: 'new' });

    const raw = adapter.getItem('ver:settings');
    const entry = JSON.parse(raw!);
    expect(entry.ver).toBe(2);
  });

  it('should not set ver field when no migrations are registered', () => {
    storage.set('cache', { data: 'temp' });

    const raw = adapter.getItem('ver:cache');
    const entry = JSON.parse(raw!);
    expect(entry.ver).toBeUndefined();
  });

  // ─── No migration needed for current version ──────────

  it('should not migrate when data is already at target version', () => {
    storage.registerMigration('settings', {
      fromVersion: 1,
      toVersion: 2,
      migrate: () => {
        throw new Error('should not be called');
      },
    });

    const v2Entry = JSON.stringify({ v: { name: 'current' }, ver: 2, ts: Date.now() });
    adapter.setItem('ver:settings', v2Entry);

    const result = storage.get<{ name: string }>('settings');
    expect(result).toEqual({ name: 'current' });
  });
});
