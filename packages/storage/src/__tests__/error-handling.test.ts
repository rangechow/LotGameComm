import { describe, it, expect, beforeEach } from 'vitest';
import { StorageManager } from '../storage-manager';
import { MemoryAdapter } from '../adapters/memory-adapter';
import type { IStorageAdapter } from '../types';

/**
 * Helper: an adapter that throws on every setItem call.
 * Used to verify error handling policies.
 */
class ThrowingAdapter implements IStorageAdapter {
  private delegate = new MemoryAdapter();

  getItem(key: string): string | null {
    return this.delegate.getItem(key);
  }

  setItem(_key: string, _value: string): void {
    throw new Error('QuotaExceededError: storage is full');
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

describe('StorageManager — error handling policies', () => {
  // ─── throw policy (default) ────────────────────────────

  describe('errorPolicy: throw', () => {
    it('should propagate adapter errors as exceptions', () => {
      const storage = new StorageManager({
        namespace: 'err',
        adapter: new ThrowingAdapter(),
        errorPolicy: 'throw',
      });

      expect(() => storage.set('key', 'value')).toThrow('QuotaExceededError');
    });

    it('should be the default policy when not specified', () => {
      const storage = new StorageManager({
        namespace: 'err',
        adapter: new ThrowingAdapter(),
      });

      expect(() => storage.set('key', 'value')).toThrow();
    });
  });

  // ─── silent policy ─────────────────────────────────────

  describe('errorPolicy: silent', () => {
    it('should return false when setItem throws', () => {
      const storage = new StorageManager({
        namespace: 'err',
        adapter: new ThrowingAdapter(),
        errorPolicy: 'silent',
      });

      const result = storage.set('key', 'value');
      expect(result).toBe(false);
    });

    it('should not throw an exception', () => {
      const storage = new StorageManager({
        namespace: 'err',
        adapter: new ThrowingAdapter(),
        errorPolicy: 'silent',
      });

      expect(() => storage.set('key', 'value')).not.toThrow();
    });
  });

  // ─── fallback policy ──────────────────────────────────

  describe('errorPolicy: fallback', () => {
    it('should switch to MemoryAdapter and retry when primary adapter throws', () => {
      const storage = new StorageManager({
        namespace: 'err',
        adapter: new ThrowingAdapter(),
        errorPolicy: 'fallback',
      });

      // First write triggers fallback — retries on MemoryAdapter and returns true
      const result = storage.set('key', 'value');
      expect(result).toBe(true);

      // The value should be readable from the MemoryAdapter
      expect(storage.get<string>('key')).toBe('value');

      // Subsequent writes should also succeed
      const retryResult = storage.set('key2', 'value2');
      expect(retryResult).toBe(true);
      expect(storage.get<string>('key2')).toBe('value2');
    });

    it('should not lose subsequent writes after fallback', () => {
      const storage = new StorageManager({
        namespace: 'err',
        adapter: new ThrowingAdapter(),
        errorPolicy: 'fallback',
      });

      // Trigger fallback
      storage.set('trigger', 'fail');

      // Subsequent writes should succeed
      storage.set('a', 1);
      storage.set('b', 2);
      expect(storage.get<number>('a')).toBe(1);
      expect(storage.get<number>('b')).toBe(2);
    });

    it('should not throw when primary adapter fails', () => {
      const storage = new StorageManager({
        namespace: 'err',
        adapter: new ThrowingAdapter(),
        errorPolicy: 'fallback',
      });

      expect(() => storage.set('key', 'value')).not.toThrow();
    });
  });
});
