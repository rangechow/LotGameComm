import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { StorageManager } from '../storage-manager';
import { MemoryAdapter } from '../adapters/memory-adapter';

describe('StorageManager — TTL expiration', () => {
  let adapter: MemoryAdapter;
  let storage: StorageManager;

  beforeEach(() => {
    vi.useFakeTimers();
    adapter = new MemoryAdapter();
    storage = new StorageManager({ namespace: 'ttl', adapter });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // ─── Data within TTL is accessible ─────────────────────

  it('should return data that has not yet expired', () => {
    storage.set('key', 'value', { ttl: 60_000 });
    expect(storage.get<string>('key')).toBe('value');
  });

  it('should set the exp field in StorageEntry when TTL is specified', () => {
    const now = Date.now();
    storage.set('key', 'value', { ttl: 5000 });
    const raw = adapter.getItem('ttl:key');
    const entry = JSON.parse(raw!);
    expect(entry.exp).toBeGreaterThanOrEqual(now + 5000);
  });

  it('should not set exp field when TTL is omitted', () => {
    storage.set('key', 'value');
    const raw = adapter.getItem('ttl:key');
    const entry = JSON.parse(raw!);
    expect(entry.exp).toBeUndefined();
  });

  it('should not set exp field when TTL is 0', () => {
    storage.set('key', 'value', { ttl: 0 });
    const raw = adapter.getItem('ttl:key');
    const entry = JSON.parse(raw!);
    expect(entry.exp).toBeUndefined();
  });

  // ─── Expired data returns null (lazy cleanup) ──────────

  it('should return null for data that has expired', () => {
    storage.set('ephemeral', 'secret', { ttl: 100 });

    // Still alive
    expect(storage.get<string>('ephemeral')).toBe('secret');

    // Advance past the TTL
    vi.advanceTimersByTime(150);

    expect(storage.get('ephemeral')).toBeNull();
  });

  it('should remove the expired key from the underlying adapter on lazy read', () => {
    storage.set('ephemeral', 'secret', { ttl: 100 });
    vi.advanceTimersByTime(150);

    // Trigger lazy cleanup via get
    storage.get('ephemeral');

    expect(adapter.getItem('ttl:ephemeral')).toBeNull();
  });

  it('should return null from has() for an expired key', () => {
    storage.set('token', 'abc', { ttl: 200 });
    expect(storage.has('token')).toBe(true);

    vi.advanceTimersByTime(250);

    expect(storage.has('token')).toBe(false);
  });

  it('should clean up expired key via has() call', () => {
    storage.set('token', 'abc', { ttl: 200 });
    vi.advanceTimersByTime(250);

    storage.has('token');

    expect(adapter.getItem('ttl:token')).toBeNull();
  });

  // ─── Boundary: just at expiration ──────────────────────

  it('should still return data when current time equals exp exactly', () => {
    storage.set('edge', 'data', { ttl: 1000 });

    // Advance exactly to the TTL boundary (not past it)
    vi.advanceTimersByTime(1000);

    // Date.now() === exp, the condition is Date.now() > exp, so data should still be accessible
    expect(storage.get<string>('edge')).toBe('data');
  });

  it('should return null 1ms after expiration', () => {
    storage.set('edge', 'data', { ttl: 1000 });
    vi.advanceTimersByTime(1001);
    expect(storage.get('edge')).toBeNull();
  });

  // ─── cleanup() removes all expired entries ─────────────

  it('should remove only expired entries during cleanup', () => {
    storage.set('expired1', 'a', { ttl: 100 });
    storage.set('expired2', 'b', { ttl: 200 });
    storage.set('alive', 'c', { ttl: 60_000 });

    vi.advanceTimersByTime(300);

    storage.cleanup();

    expect(adapter.getItem('ttl:expired1')).toBeNull();
    expect(adapter.getItem('ttl:expired2')).toBeNull();
    expect(adapter.getItem('ttl:alive')).not.toBeNull();
    expect(storage.get<string>('alive')).toBe('c');
  });

  it('should not remove entries without TTL during cleanup', () => {
    storage.set('permanent', 'data');
    storage.set('ephemeral', 'temp', { ttl: 100 });

    vi.advanceTimersByTime(150);

    storage.cleanup();

    expect(storage.get<string>('permanent')).toBe('data');
    expect(storage.get('ephemeral')).toBeNull();
  });

  it('should be a no-op when no entries are expired', () => {
    storage.set('a', 1, { ttl: 60_000 });
    storage.set('b', 2);

    storage.cleanup();

    expect(storage.get<number>('a')).toBe(1);
    expect(storage.get<number>('b')).toBe(2);
  });

  it('should handle cleanup on an empty namespace gracefully', () => {
    expect(() => storage.cleanup()).not.toThrow();
  });

  // ─── keys() filters out expired entries ──────────────

  it('should not include expired keys in keys() result', () => {
    storage.set('expired1', 'a', { ttl: 100 });
    storage.set('alive', 'b', { ttl: 60_000 });
    storage.set('permanent', 'c');

    vi.advanceTimersByTime(150);

    const result = storage.keys();
    expect(result).not.toContain('expired1');
    expect(result).toContain('alive');
    expect(result).toContain('permanent');
  });

  it('should lazily clean up expired entries when keys() is called', () => {
    storage.set('temp', 'data', { ttl: 100 });
    vi.advanceTimersByTime(150);

    storage.keys();

    expect(adapter.getItem('ttl:temp')).toBeNull();
  });
});
