import type { IStorageAdapter } from '../types.js';

declare const wx: {
  getStorageSync(key: string): any;
  setStorageSync(key: string, data: any): void;
  removeStorageSync(key: string): void;
  clearStorageSync(): void;
  getStorageInfoSync(): { keys: string[]; currentSize: number; limitSize: number };
};

/**
 * 微信小游戏存储适配器
 */
export class WxAdapter implements IStorageAdapter {
  getItem(key: string): string | null {
    try {
      const value = wx.getStorageSync(key);
      // wx.getStorageSync 在 key 不存在时返回空字符串 ""
      // 注意：StorageManager 总是存储 JSON 对象（以 "{" 开头），
      // 因此实际存储的值不可能是空字符串，此处不影响正确性。
      if (value === '' || value === undefined || value === null) {
        return null;
      }
      return typeof value === 'string' ? value : JSON.stringify(value);
    } catch {
      return null;
    }
  }

  setItem(key: string, value: string): void {
    wx.setStorageSync(key, value);
  }

  removeItem(key: string): void {
    wx.removeStorageSync(key);
  }

  clear(): void {
    wx.clearStorageSync();
  }

  keys(): string[] {
    const info = wx.getStorageInfoSync();
    return info.keys;
  }

  getStorageInfo(): { currentSize: number; limitSize: number } {
    const info = wx.getStorageInfoSync();
    return {
      currentSize: info.currentSize * 1024,
      limitSize: info.limitSize * 1024,
    };
  }
}
