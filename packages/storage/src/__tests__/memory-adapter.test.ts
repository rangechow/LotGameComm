import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryAdapter } from '../adapters/memory-adapter';

describe('MemoryAdapter', () => {
  let adapter: MemoryAdapter;

  beforeEach(() => {
    adapter = new MemoryAdapter();
  });

  // ─── getItem / setItem round-trip ──────────────────────

  it('should return null for a missing key', () => {
    expect(adapter.getItem('nonexistent')).toBeNull();
  });

  it('should store and retrieve a string value', () => {
    adapter.setItem('key', 'value');
    expect(adapter.getItem('key')).toBe('value');
  });

  it('should overwrite an existing key', () => {
    adapter.setItem('key', 'first');
    adapter.setItem('key', 'second');
    expect(adapter.getItem('key')).toBe('second');
  });

  it('should store empty string as a valid value', () => {
    adapter.setItem('empty', '');
    expect(adapter.getItem('empty')).toBe('');
  });

  // ─── removeItem ────────────────────────────────────────

  it('should delete an existing key', () => {
    adapter.setItem('key', 'value');
    adapter.removeItem('key');
    expect(adapter.getItem('key')).toBeNull();
  });

  it('should not throw when removing a non-existent key', () => {
    expect(() => adapter.removeItem('nonexistent')).not.toThrow();
  });

  // ─── clear ─────────────────────────────────────────────

  it('should remove all data on clear', () => {
    adapter.setItem('a', '1');
    adapter.setItem('b', '2');
    adapter.setItem('c', '3');
    adapter.clear();
    expect(adapter.keys()).toEqual([]);
    expect(adapter.getItem('a')).toBeNull();
  });

  it('should not throw when clearing an empty store', () => {
    expect(() => adapter.clear()).not.toThrow();
  });

  // ─── keys ──────────────────────────────────────────────

  it('should return all stored keys', () => {
    adapter.setItem('a', '1');
    adapter.setItem('b', '2');
    adapter.setItem('c', '3');
    expect(adapter.keys()).toEqual(expect.arrayContaining(['a', 'b', 'c']));
    expect(adapter.keys()).toHaveLength(3);
  });

  it('should return an empty array when store is empty', () => {
    expect(adapter.keys()).toEqual([]);
  });

  it('should not include removed keys', () => {
    adapter.setItem('a', '1');
    adapter.setItem('b', '2');
    adapter.removeItem('a');
    expect(adapter.keys()).toEqual(['b']);
  });

  // ─── data isolation across instances ───────────────────

  it('should isolate data between separate MemoryAdapter instances', () => {
    const adapter1 = new MemoryAdapter();
    const adapter2 = new MemoryAdapter();

    adapter1.setItem('key', 'from-adapter1');

    expect(adapter1.getItem('key')).toBe('from-adapter1');
    expect(adapter2.getItem('key')).toBeNull();
    expect(adapter2.keys()).toEqual([]);
  });

  it('should not share data when one instance is cleared', () => {
    const adapter1 = new MemoryAdapter();
    const adapter2 = new MemoryAdapter();

    adapter1.setItem('shared', 'value');
    adapter2.setItem('shared', 'value');

    adapter1.clear();

    expect(adapter1.getItem('shared')).toBeNull();
    expect(adapter2.getItem('shared')).toBe('value');
  });
});
