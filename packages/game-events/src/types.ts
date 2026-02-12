// ─── 事件回调类型 ──────────────────────────────────────────
export type EventCallback<T = any> = (...args: any[]) => void;

// ─── 事件总线接口 ──────────────────────────────────────────
/**
 * 通用事件总线接口
 * 所有模块通过共享 IEventBus 实例进行松散通信
 */
export interface IEventBus<T extends Record<string, any> = Record<string, any>> {
  on<K extends keyof T>(event: K, callback: EventCallback<T[K]>, scope?: string): void;
  off<K extends keyof T>(event: K, callback: EventCallback<T[K]>): void;
  once<K extends keyof T>(event: K, callback: EventCallback<T[K]>): void;
  emit<K extends keyof T>(event: K, ...args: any[]): void;
  offByScope(scope: string): void;
  removeAllListeners<K extends keyof T>(event?: K): void;
}
