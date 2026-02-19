import { describe, it, expect, beforeEach, vi } from 'vitest';
import { StorageManager } from '../storage-manager';
import { MemoryAdapter } from '../adapters/memory-adapter';
import type { IStorageAdapter } from '../types';

/**
 * Helper: an adapter that throws on the Nth setItem call.
 * Useful for verifying setMany rollback behavior.
 */
class FailOnNthSetAdapter implements IStorageAdapter {
  private delegate = new MemoryAdapter();
  private callCount = 0;

  constructor(private readonly failOnCall: number) {}

  getItem(key: string): string | null {
    return this.delegate.getItem(key);
  }

  setItem(key: string, value: string): void {
    this.callCount++;
    if (this.callCount === this.failOnCall) {
      throw new Error(`Simulated write failure on call #${this.failOnCall}`);
    }
    this.delegate.setItem(key, value);
  }

  removeItem(key: string): void {
    this.delegate.removeItem(key);
  }

  clear(): void {
    this.delegate.clear();
  }

  keys(): string[] {
    return this.delegate.keys();
  }
}

describe('StorageManager — batch operations', () => {
  let adapter: MemoryAdapter;
  let storage: StorageManager;

  beforeEach(() => {
    adapter = new MemoryAdapter();
    storage = new StorageManager({ namespace: 'batch', adapter });
  });

  // ─── setMany writes all entries ────────────────────────

  it('should write all entries atomically', () => {
    const result = storage.setMany([
      { key: 'a', value: 1 },
      { key: 'b', value: 2 },
      { key: 'c', value: 3 },
    ]);

    expect(result).toBe(true);
    expect(storage.get<number>('a')).toBe(1);
    expect(storage.get<number>('b')).toBe(2);
    expect(storage.get<number>('c')).toBe(3);
  });

  it('should support TTL in setMany entries', () => {
    vi.useFakeTimers();
    try {
      storage.setMany([
        { key: 'temp', value: 'data', ttl: 100 },
        { key: 'perm', value: 'data' },
      ]);

      expect(storage.get<string>('temp')).toBe('data');

      vi.advanceTimersByTime(150);

      expect(storage.get('temp')).toBeNull();
      expect(storage.get<string>('perm')).toBe('data');
    } finally {
      vi.useRealTimers();
    }
  });

  it('should handle empty entries array', () => {
    const result = storage.setMany([]);
    expect(result).toBe(true);
  });

  // ─── setMany rolls back on failure ─────────────────────

  it('should roll back all entries when one write fails (throw policy)', () => {
    // FailOnNthSetAdapter: fail on the 2nd setItem call overall.
    // The StorageManager will call setItem for each entry.
    const failingAdapter = new FailOnNthSetAdapter(2);
    const failingStorage = new StorageManager({
      namespace: 'batch',
      adapter: failingAdapter,
      errorPolicy: 'throw',
    });

    expect(() => {
      failingStorage.setMany([
        { key: 'a', value: 1 },
        { key: 'b', value: 2 },
        { key: 'c', value: 3 },
      ]);
    }).toThrow();

    // After rollback, all keys should be absent since they did not exist prior
    expect(failingStorage.get('a')).toBeNull();
  });

  it('should restore previous values during rollback', () => {
    // Pre-seed a value
    adapter.setItem('batch:a', JSON.stringify({ v: 'original', ts: 1 }));

    // FailOnNthSetAdapter won't help here because we need a fresh adapter
    // with pre-seeded data. Instead, mock the adapter.
    const mockAdapter: IStorageAdapter = {
      getItem: (key: string) => adapter.getItem(key),
      setItem: vi.fn().mockImplementation((key: string, value: string) => {
        if (key === 'batch:b') {
          throw new Error('write failure');
        }
        adapter.setItem(key, value);
      }),
      removeItem: (key: string) => adapter.removeItem(key),
      clear: () => adapter.clear(),
      keys: () => adapter.keys(),
    };

    const failingStorage = new StorageManager({
      namespace: 'batch',
      adapter: mockAdapter,
      errorPolicy: 'throw',
    });

    expect(() => {
      failingStorage.setMany([
        { key: 'a', value: 'new-value' },
        { key: 'b', value: 'should-fail' },
      ]);
    }).toThrow();

    // 'a' should be rolled back to its original value in the underlying adapter
    const raw = adapter.getItem('batch:a');
    expect(raw).not.toBeNull();
    const entry = JSON.parse(raw!);
    expect(entry.v).toBe('original');
  });

  it('should return false on setMany failure with silent error policy', () => {
    const failingAdapter = new FailOnNthSetAdapter(2);
    const silentStorage = new StorageManager({
      namespace: 'batch',
      adapter: failingAdapter,
      errorPolicy: 'silent',
    });

    const result = silentStorage.setMany([
      { key: 'a', value: 1 },
      { key: 'b', value: 2 },
    ]);

    expect(result).toBe(false);
  });

  // ─── getMany returns Map ───────────────────────────────

  it('should return a Map of all requested keys', () => {
    storage.set('x', 10);
    storage.set('y', 20);

    const result = storage.getMany<number>(['x', 'y', 'z']);

    expect(result).toBeInstanceOf(Map);
    expect(result.get('x')).toBe(10);
    expect(result.get('y')).toBe(20);
    expect(result.get('z')).toBeNull();
  });

  it('should return all nulls for entirely non-existent keys', () => {
    const result = storage.getMany(['missing1', 'missing2']);
    expect(result.get('missing1')).toBeNull();
    expect(result.get('missing2')).toBeNull();
  });

  it('should handle empty keys array', () => {
    const result = storage.getMany([]);
    expect(result.size).toBe(0);
  });

  // ─── removeMany deletes multiple keys ──────────────────

  it('should remove all specified keys', () => {
    storage.set('a', 1);
    storage.set('b', 2);
    storage.set('c', 3);

    storage.removeMany(['a', 'c']);

    expect(storage.get('a')).toBeNull();
    expect(storage.get<number>('b')).toBe(2);
    expect(storage.get('c')).toBeNull();
  });

  it('should not throw when removing non-existent keys in removeMany', () => {
    expect(() => storage.removeMany(['ghost1', 'ghost2'])).not.toThrow();
  });

  it('should handle empty keys array in removeMany', () => {
    storage.set('survive', 'yes');
    storage.removeMany([]);
    expect(storage.get<string>('survive')).toBe('yes');
  });
});
