import { EventCallback } from './types.js';

/**
 * 事件发射器
 *
 * 提供类型安全的事件发布/订阅系统，支持：
 * - 多事件订阅 (on / off / once)
 * - 监听器内存管理（自动清理、最大监听器数限制）
 * - 作用域管理（按作用域批量移除监听器）
 */
export class EventEmitter<T extends Record<string, any> = Record<string, any>> {
  private events: Map<keyof T, Set<EventCallback>> = new Map();
  /** 作用域 → 监听器映射，用于按作用域批量移除 */
  private scopeListeners: Map<string, Array<{ event: keyof T; callback: EventCallback }>> = new Map();
  /** 每个事件的最大监听器数，0 表示不限制 */
  private maxListeners: number = 0;

  /**
   * 设置每个事件的最大监听器数量（0 = 不限制）
   */
  setMaxListeners(n: number): void {
    this.maxListeners = n;
  }

  /**
   * 获取最大监听器数量
   */
  getMaxListeners(): number {
    return this.maxListeners;
  }

  /**
   * 订阅事件
   * @param scope 可选作用域，用于批量移除
   */
  on<K extends keyof T>(event: K, callback: EventCallback<T[K]>, scope?: string): void {
    if (!this.events.has(event)) {
      this.events.set(event, new Set());
    }

    const callbacks = this.events.get(event)!;

    // 检查最大监听器数
    if (this.maxListeners > 0 && callbacks.size >= this.maxListeners) {
      console.warn(
        `[EventEmitter] 事件 "${String(event)}" 的监听器数量已达上限 (${this.maxListeners})，新增监听器可能导致内存泄漏`
      );
    }

    callbacks.add(callback as EventCallback);

    // 记录作用域
    if (scope) {
      if (!this.scopeListeners.has(scope)) {
        this.scopeListeners.set(scope, []);
      }
      this.scopeListeners.get(scope)!.push({ event, callback: callback as EventCallback });
    }
  }

  /**
   * 取消订阅事件
   */
  off<K extends keyof T>(event: K, callback: EventCallback<T[K]>): void {
    const callbacks = this.events.get(event);
    if (callbacks) {
      callbacks.delete(callback as EventCallback);
      if (callbacks.size === 0) {
        this.events.delete(event);
      }
    }
  }

  /**
   * 一次性订阅事件
   */
  once<K extends keyof T>(event: K, callback: EventCallback<T[K]>): void {
    const wrapper: EventCallback = (...args: any[]) => {
      (callback as EventCallback)(...args);
      this.off(event, wrapper as EventCallback<T[K]>);
    };
    this.on(event, wrapper as EventCallback<T[K]>);
  }

  /**
   * 触发事件（支持多参数）
   */
  emit<K extends keyof T>(event: K, ...args: any[]): void {
    const callbacks = this.events.get(event);
    if (callbacks) {
      const callbacksCopy = new Set(callbacks);
      callbacksCopy.forEach(callback => {
        try {
          callback(...args);
        } catch (error) {
          console.error(`[EventEmitter] 事件 "${String(event)}" 的回调执行出错:`, error);
        }
      });
    }
  }

  /**
   * 按作用域移除所有监听器
   */
  offByScope(scope: string): void {
    const listeners = this.scopeListeners.get(scope);
    if (!listeners) return;

    for (const { event, callback } of listeners) {
      const callbacks = this.events.get(event);
      if (callbacks) {
        callbacks.delete(callback);
        if (callbacks.size === 0) {
          this.events.delete(event);
        }
      }
    }
    this.scopeListeners.delete(scope);
  }

  /**
   * 检查是否有指定事件的监听器
   */
  hasListeners<K extends keyof T>(event: K): boolean {
    const callbacks = this.events.get(event);
    return callbacks ? callbacks.size > 0 : false;
  }

  /**
   * 获取指定事件的监听器数量
   */
  listenerCount<K extends keyof T>(event: K): number {
    const callbacks = this.events.get(event);
    return callbacks ? callbacks.size : 0;
  }

  /**
   * 移除指定事件（或所有事件）的监听器
   */
  removeAllListeners<K extends keyof T>(event?: K): void {
    if (event) {
      this.events.delete(event);
    } else {
      this.events.clear();
      this.scopeListeners.clear();
    }
  }

  /**
   * 获取所有事件名称
   */
  eventNames(): Array<keyof T> {
    return Array.from(this.events.keys());
  }

  /**
   * 销毁事件发射器
   */
  destroy(): void {
    this.removeAllListeners();
  }
}
