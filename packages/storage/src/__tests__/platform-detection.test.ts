import { describe, it, expect, afterEach, vi } from 'vitest';

/**
 * We need to test createDefaultAdapter which is exported from '../adapters/index'.
 * Since it references global `wx` and `localStorage`, we must carefully control
 * the global environment per test using vi.stubGlobal / vi.unstubAllGlobals.
 *
 * Because vi.resetModules() causes dynamic imports to produce different class
 * references than static imports, we use constructor.name checks and also
 * pull the class references from the same dynamic import.
 */
describe('createDefaultAdapter — platform detection', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('should return MemoryAdapter when neither wx nor localStorage exist', async () => {
    vi.stubGlobal('wx', undefined);
    vi.stubGlobal('localStorage', undefined);

    const mod = await import('../adapters/index');
    const adapter = mod.createDefaultAdapter();

    expect(adapter).toBeInstanceOf(mod.MemoryAdapter);
    expect(adapter.constructor.name).toBe('MemoryAdapter');
  });

  it('should return WxAdapter when wx.setStorageSync is a function', async () => {
    vi.stubGlobal('wx', {
      setStorageSync: vi.fn(),
      getStorageSync: vi.fn(),
      removeStorageSync: vi.fn(),
      clearStorageSync: vi.fn(),
      getStorageInfoSync: vi.fn().mockReturnValue({ keys: [], currentSize: 0, limitSize: 10240 }),
    });
    vi.stubGlobal('localStorage', undefined);

    const mod = await import('../adapters/index');
    const adapter = mod.createDefaultAdapter();

    expect(adapter).toBeInstanceOf(mod.WxAdapter);
    expect(adapter.constructor.name).toBe('WxAdapter');
  });

  it('should return WebAdapter when localStorage exists but wx does not', async () => {
    vi.stubGlobal('wx', undefined);
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
      key: vi.fn(),
      length: 0,
    });

    const mod = await import('../adapters/index');
    const adapter = mod.createDefaultAdapter();

    expect(adapter).toBeInstanceOf(mod.WebAdapter);
    expect(adapter.constructor.name).toBe('WebAdapter');
  });

  it('should prefer WxAdapter over WebAdapter when both wx and localStorage exist', async () => {
    vi.stubGlobal('wx', {
      setStorageSync: vi.fn(),
      getStorageSync: vi.fn(),
      removeStorageSync: vi.fn(),
      clearStorageSync: vi.fn(),
      getStorageInfoSync: vi.fn().mockReturnValue({ keys: [], currentSize: 0, limitSize: 10240 }),
    });
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
      key: vi.fn(),
      length: 0,
    });

    const mod = await import('../adapters/index');
    const adapter = mod.createDefaultAdapter();

    expect(adapter).toBeInstanceOf(mod.WxAdapter);
    expect(adapter.constructor.name).toBe('WxAdapter');
  });

  it('should return MemoryAdapter when wx exists but setStorageSync is not a function', async () => {
    vi.stubGlobal('wx', { someOtherApi: vi.fn() });
    vi.stubGlobal('localStorage', undefined);

    const mod = await import('../adapters/index');
    const adapter = mod.createDefaultAdapter();

    expect(adapter).toBeInstanceOf(mod.MemoryAdapter);
    expect(adapter.constructor.name).toBe('MemoryAdapter');
  });
});
