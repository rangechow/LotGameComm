import type { IStorageAdapter } from '../types.js';
import { WebAdapter } from './web-adapter.js';
import { WxAdapter } from './wx-adapter.js';
import { MemoryAdapter } from './memory-adapter.js';

export { WebAdapter, WxAdapter, MemoryAdapter };

// eslint-disable-next-line no-var -- 平台检测需要全局变量声明
declare const wx: { setStorageSync?: Function };

/**
 * 自动检测运行平台并返回对应的存储适配器
 *
 * 优先级：微信小游戏 → Web localStorage → 内存（降级）
 */
export function createDefaultAdapter(): IStorageAdapter {
  // 优先检测微信环境（微信小游戏可能也有 localStorage polyfill）
  if (typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') {
    return new WxAdapter();
  }
  if (typeof localStorage !== 'undefined') {
    return new WebAdapter();
  }
  return new MemoryAdapter();
}
