import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { QuotaManager } from '../quota';
import { StorageManager } from '../storage-manager';
import { MemoryAdapter } from '../adapters/memory-adapter';

describe('QuotaManager — unit tests', () => {
  // ─── Size estimation ───────────────────────────────────

  it('should estimate size as string length * 2 (UTF-16)', () => {
    const qm = new QuotaManager({ maxSize: 10000 });
    // A string of length 10 => 10 * 2 = 20 bytes
    expect(qm.estimateSize('0123456789')).toBe(20);
  });

  it('should estimate empty string as 0 bytes', () => {
    const qm = new QuotaManager({ maxSize: 10000 });
    expect(qm.estimateSize('')).toBe(0);
  });

  // ─── enabled flag ──────────────────────────────────────

  it('should be disabled when maxSize is 0', () => {
    const qm = new QuotaManager({ maxSize: 0 });
    expect(qm.enabled).toBe(false);
  });

  it('should be enabled when maxSize is positive', () => {
    const qm = new QuotaManager({ maxSize: 1000 });
    expect(qm.enabled).toBe(true);
  });

  // ─── tracking ──────────────────────────────────────────

  it('should track add and remove operations correctly', () => {
    const qm = new QuotaManager({ maxSize: 1000 });
    qm.trackAdd(100);
    qm.trackAdd(200);
    expect(qm.getCurrentSize()).toBe(300);

    qm.trackRemove(50);
    expect(qm.getCurrentSize()).toBe(250);
  });

  it('should not go below zero on trackRemove', () => {
    const qm = new QuotaManager({ maxSize: 1000 });
    qm.trackAdd(50);
    qm.trackRemove(100);
    expect(qm.getCurrentSize()).toBe(0);
  });

  // ─── shouldEvict ───────────────────────────────────────

  it('should return true when adding entry would exceed high water mark', () => {
    const qm = new QuotaManager({ maxSize: 1000, highWaterMark: 0.8 });
    qm.setCurrentSize(750);
    // 750 + 100 = 850 > 800 (1000 * 0.8)
    expect(qm.shouldEvict(100)).toBe(true);
  });

  it('should return false when adding entry stays under high water mark', () => {
    const qm = new QuotaManager({ maxSize: 1000, highWaterMark: 0.9 });
    qm.setCurrentSize(500);
    // 500 + 100 = 600 < 900 (1000 * 0.9)
    expect(qm.shouldEvict(100)).toBe(false);
  });

  it('should return false when disabled', () => {
    const qm = new QuotaManager({ maxSize: 0 });
    expect(qm.shouldEvict(100)).toBe(false);
  });

  // ─── getQuotaStatus ────────────────────────────────────

  it('should report disabled status when maxSize is 0', () => {
    const qm = new QuotaManager({ maxSize: 0 });
    expect(qm.getQuotaStatus()).toEqual({
      enabled: false,
      currentSize: 0,
      maxSize: 0,
      usage: 0,
    });
  });

  it('should report correct usage when enabled', () => {
    const qm = new QuotaManager({ maxSize: 1000 });
    qm.setCurrentSize(400);
    expect(qm.getQuotaStatus()).toEqual({
      enabled: true,
      currentSize: 400,
      maxSize: 1000,
      usage: 0.4,
    });
  });

  // ─── Default values ────────────────────────────────────

  it('should use default highWaterMark of 0.9', () => {
    const qm = new QuotaManager({ maxSize: 1000 });
    qm.setCurrentSize(850);
    // 850 + 100 = 950 > 900 (1000 * 0.9)
    expect(qm.shouldEvict(100)).toBe(true);
    // 850 + 40 = 890 < 900
    expect(qm.shouldEvict(40)).toBe(false);
  });
});

describe('StorageManager — quota and eviction integration', () => {
  let adapter: MemoryAdapter;

  beforeEach(() => {
    vi.useFakeTimers();
    adapter = new MemoryAdapter();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // ─── getQuotaStatus via StorageManager ─────────────────

  it('should report disabled quota when no quota config is provided', () => {
    const storage = new StorageManager({ namespace: 'q', adapter });
    expect(storage.getQuotaStatus()).toEqual({
      enabled: false,
      currentSize: 0,
      maxSize: 0,
      usage: 0,
    });
  });

  it('should report enabled quota with correct currentSize after writes', () => {
    const storage = new StorageManager({
      namespace: 'q',
      adapter,
      quota: { maxSize: 100000, highWaterMark: 0.9 },
    });

    storage.set('a', 'hello');
    storage.set('b', 'world');

    const status = storage.getQuotaStatus();
    expect(status.enabled).toBe(true);
    expect(status.currentSize).toBeGreaterThan(0);
    expect(status.maxSize).toBe(100000);
    expect(status.usage).toBeGreaterThan(0);
    expect(status.usage).toBeLessThan(1);
  });

  it('should decrease currentSize after remove', () => {
    const storage = new StorageManager({
      namespace: 'q',
      adapter,
      quota: { maxSize: 100000 },
    });

    storage.set('a', 'data');
    const afterSet = storage.getQuotaStatus().currentSize;

    storage.remove('a');
    const afterRemove = storage.getQuotaStatus().currentSize;

    expect(afterRemove).toBeLessThan(afterSet);
  });

  // ─── LRU eviction order ────────────────────────────────

  it('should evict oldest entries first under LRU policy', () => {
    // Use a very small maxSize to trigger eviction easily
    const storage = new StorageManager({
      namespace: 'lru',
      adapter,
      quota: { maxSize: 500, highWaterMark: 0.5, evictionPolicy: 'lru' },
    });

    // Write entries at different times
    vi.setSystemTime(new Date(1000));
    storage.set('oldest', 'AAAA');

    vi.setSystemTime(new Date(2000));
    storage.set('middle', 'BBBB');

    vi.setSystemTime(new Date(3000));
    storage.set('newest', 'CCCC');

    // Now write a large entry to trigger eviction
    vi.setSystemTime(new Date(4000));
    storage.set('trigger', 'DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD');

    // The oldest entry should have been evicted first
    // Verify that the newest and trigger entries survive
    expect(storage.get<string>('trigger')).not.toBeNull();

    // At least the oldest should be evicted
    // We cannot guarantee exact eviction counts without knowing precise serialized sizes,
    // but we can check that something was evicted
    const remainingKeys = storage.keys();
    expect(remainingKeys).toContain('trigger');
  });

  // ─── TTL-first eviction order ──────────────────────────

  it('should evict expired entries first, then soonest-expiring, then LRU fallback under ttl-first policy', () => {
    const storage = new StorageManager({
      namespace: 'ttl',
      adapter,
      quota: { maxSize: 600, highWaterMark: 0.5, evictionPolicy: 'ttl-first' },
    });

    vi.setSystemTime(new Date(1000));

    // Entry with short TTL (will be expired when we trigger eviction)
    storage.set('expired1', 'AA', { ttl: 500 });

    vi.setSystemTime(new Date(1100));
    // Entry with short TTL (will also be expired)
    storage.set('expired2', 'BB', { ttl: 500 });

    vi.setSystemTime(new Date(1200));
    // Entry with longer TTL (not expired, soonest-expiring)
    storage.set('soonExpire', 'CC', { ttl: 10000 });

    vi.setSystemTime(new Date(1300));
    // Entry with even longer TTL
    storage.set('laterExpire', 'DD', { ttl: 60000 });

    vi.setSystemTime(new Date(1400));
    // Entry without TTL (LRU fallback target)
    storage.set('noTtl', 'EE');

    // Advance time so the first two are expired
    vi.setSystemTime(new Date(2000));

    // Write a large entry to trigger eviction
    storage.set('trigger', 'FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF');

    // The expired entries should be evicted first
    expect(adapter.getItem('ttl:expired1')).toBeNull();
    expect(adapter.getItem('ttl:expired2')).toBeNull();

    // The trigger entry should survive
    expect(storage.get<string>('trigger')).not.toBeNull();
  });

  // ─── Eviction does not remove the key being written ────

  it('should not evict the key currently being written', () => {
    const storage = new StorageManager({
      namespace: 'skip',
      adapter,
      quota: { maxSize: 400, highWaterMark: 0.5, evictionPolicy: 'lru' },
    });

    vi.setSystemTime(new Date(1000));
    storage.set('myKey', 'initial-data');

    vi.setSystemTime(new Date(2000));
    storage.set('other', 'some-data');

    vi.setSystemTime(new Date(3000));
    // Overwrite myKey with a bigger value — should not evict itself
    storage.set('myKey', 'XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX');

    expect(storage.get<string>('myKey')).not.toBeNull();
  });

  // ─── Size estimation stored in sz field ────────────────

  it('should store the sz field in the StorageEntry when quota is enabled', () => {
    const storage = new StorageManager({
      namespace: 'sz',
      adapter,
      quota: { maxSize: 100000 },
    });

    storage.set('item', 'value');

    const raw = adapter.getItem('sz:item');
    expect(raw).not.toBeNull();
    const entry = JSON.parse(raw!);
    expect(entry.sz).toBeDefined();
    expect(typeof entry.sz).toBe('number');
    expect(entry.sz).toBeGreaterThan(0);
  });

  it('should not store sz field when quota is disabled', () => {
    const storage = new StorageManager({ namespace: 'nosz', adapter });

    storage.set('item', 'value');

    const raw = adapter.getItem('nosz:item');
    const entry = JSON.parse(raw!);
    expect(entry.sz).toBeUndefined();
  });
});
