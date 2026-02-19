import { describe, it, expect, beforeEach } from 'vitest';
import { StorageManager } from '../storage-manager';
import { MemoryAdapter } from '../adapters/memory-adapter';
import type { IStorageAdapter } from '../types';

describe('StorageManager — basics', () => {
  let adapter: MemoryAdapter;
  let storage: StorageManager;

  beforeEach(() => {
    adapter = new MemoryAdapter();
    storage = new StorageManager({ namespace: 'test', adapter });
  });

  // ─── set / get round-trip ──────────────────────────────

  it('should store and retrieve a primitive value', () => {
    storage.set('name', 'Alice');
    expect(storage.get<string>('name')).toBe('Alice');
  });

  it('should store and retrieve a number', () => {
    storage.set('score', 42);
    expect(storage.get<number>('score')).toBe(42);
  });

  it('should store and retrieve an object via JSON serialization', () => {
    const user = { name: 'Bob', age: 30, active: true };
    storage.set('user', user);
    expect(storage.get<typeof user>('user')).toEqual(user);
  });

  it('should store and retrieve an array', () => {
    const items = [1, 'two', { three: 3 }];
    storage.set('items', items);
    expect(storage.get('items')).toEqual(items);
  });

  it('should store and retrieve a boolean', () => {
    storage.set('flag', false);
    expect(storage.get<boolean>('flag')).toBe(false);
  });

  it('should store null as a valid business value', () => {
    storage.set('nullable', null);
    expect(storage.get('nullable')).toBeNull();
  });

  // ─── get returns null for non-existent key ─────────────

  it('should return null for a non-existent key', () => {
    expect(storage.get('nonexistent')).toBeNull();
  });

  // ─── get returns null for corrupted data ───────────────

  it('should return null when adapter contains invalid JSON', () => {
    adapter.setItem('test:corrupt', 'not-valid-json{{{');
    expect(storage.get('corrupt')).toBeNull();
  });

  it('should return null when adapter contains valid JSON but no "v" field', () => {
    adapter.setItem('test:nofield', JSON.stringify({ ts: Date.now() }));
    expect(storage.get('nofield')).toBeNull();
  });

  // ─── namespace isolation ───────────────────────────────

  it('should prefix keys with namespace in the underlying adapter', () => {
    storage.set('token', 'abc');
    expect(adapter.getItem('test:token')).not.toBeNull();
    expect(adapter.getItem('token')).toBeNull();
  });

  it('should isolate data between two managers with different namespaces sharing the same adapter', () => {
    const authStorage = new StorageManager({ namespace: 'auth', adapter });
    const gameStorage = new StorageManager({ namespace: 'game', adapter });

    authStorage.set('token', 'auth-token-123');
    gameStorage.set('token', 'game-token-456');

    expect(authStorage.get<string>('token')).toBe('auth-token-123');
    expect(gameStorage.get<string>('token')).toBe('game-token-456');
  });

  it('should not include keys from other namespaces in keys()', () => {
    const authStorage = new StorageManager({ namespace: 'auth', adapter });
    const gameStorage = new StorageManager({ namespace: 'game', adapter });

    authStorage.set('token', 'val');
    authStorage.set('userId', 'val');
    gameStorage.set('level', 'val');

    expect(authStorage.keys()).toEqual(expect.arrayContaining(['token', 'userId']));
    expect(authStorage.keys()).toHaveLength(2);
    expect(gameStorage.keys()).toEqual(['level']);
  });

  // ─── remove ────────────────────────────────────────────

  it('should remove a single key', () => {
    storage.set('token', 'secret');
    storage.remove('token');
    expect(storage.get('token')).toBeNull();
  });

  it('should not throw when removing a non-existent key', () => {
    expect(() => storage.remove('nonexistent')).not.toThrow();
  });

  // ─── has ───────────────────────────────────────────────

  it('should return true for an existing key', () => {
    storage.set('key', 'value');
    expect(storage.has('key')).toBe(true);
  });

  it('should return false for a non-existent key', () => {
    expect(storage.has('nonexistent')).toBe(false);
  });

  it('should return false for corrupted data', () => {
    adapter.setItem('test:corrupt', 'not-valid-json');
    expect(storage.has('corrupt')).toBe(false);
  });

  // ─── clear ─────────────────────────────────────────────

  it('should clear only keys in the current namespace', () => {
    const authStorage = new StorageManager({ namespace: 'auth', adapter });
    const gameStorage = new StorageManager({ namespace: 'game', adapter });

    authStorage.set('token', 'val');
    gameStorage.set('level', 'val');

    authStorage.clear();

    expect(authStorage.get('token')).toBeNull();
    expect(gameStorage.get<string>('level')).toBe('val');
  });

  it('should result in an empty keys() after clear', () => {
    storage.set('a', 1);
    storage.set('b', 2);
    storage.clear();
    expect(storage.keys()).toEqual([]);
  });

  // ─── keys ──────────────────────────────────────────────

  it('should return all keys without namespace prefix', () => {
    storage.set('alpha', 1);
    storage.set('beta', 2);
    const keys = storage.keys();
    expect(keys).toEqual(expect.arrayContaining(['alpha', 'beta']));
    expect(keys).toHaveLength(2);
  });

  // ─── set returns true on success ───────────────────────

  it('should return true on successful write', () => {
    expect(storage.set('key', 'value')).toBe(true);
  });

  // ─── StorageEntry structure verification ───────────────

  it('should write a StorageEntry structure with v and ts fields', () => {
    storage.set('check', 'data');
    const raw = adapter.getItem('test:check');
    expect(raw).not.toBeNull();
    const entry = JSON.parse(raw!);
    expect(entry).toHaveProperty('v', 'data');
    expect(entry).toHaveProperty('ts');
    expect(typeof entry.ts).toBe('number');
  });
});
