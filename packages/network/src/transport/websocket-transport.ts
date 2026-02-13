import { EventEmitter } from '@rangechow/game-events';
import { ReconnectConfig } from '../types/index.js';
import type { ITransport } from './transport-interface.js';

/**
 * WebSocket 连接状态
 */
export type WebSocketState = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'reconnecting';

/**
 * WebSocket 传输层配置
 */
export interface WebSocketTransportOptions {
  url: string;
  protocols?: string | string[];
  timeout?: number;
  reconnect?: ReconnectConfig;
}

/**
 * WebSocket 传输层事件
 */
export interface WebSocketTransportEvents {
  'connecting': () => void;
  'connected': () => void;
  'disconnected': (code: number, reason: string) => void;
  'reconnecting': (attempt: number, maxAttempts: number) => void;
  'reconnect-failed': () => void;
  'error': (error: Error) => void;
  'message': (data: string | ArrayBuffer) => void;
}

/**
 * 默认重连配置
 */
const DEFAULT_RECONNECT_CONFIG: ReconnectConfig = {
  enabled: true,
  maxAttempts: 3,
  baseDelay: 2000,
  maxDelay: 30000,
  backoffFactor: 1.5,
  resetAfterConnected: true,
};

/**
 * WebSocket 传输层
 * 负责管理 WebSocket 连接生命周期、状态机、自动重连和消息收发
 */
export class WebSocketTransport extends EventEmitter<WebSocketTransportEvents> implements ITransport {
  private ws: WebSocket | null = null;
  private state: WebSocketState = 'idle';
  private options: Required<Pick<WebSocketTransportOptions, 'url' | 'timeout'>> & WebSocketTransportOptions;
  private reconnectConfig: ReconnectConfig;
  private reconnectCount = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connectionTimeoutTimer: ReturnType<typeof setTimeout> | null = null;

  /** 离线消息队列 */
  private messageQueue: Array<string | ArrayBuffer | ArrayBufferView | Blob> = [];
  private maxQueueSize = 100;

  /** 是否是手动断开（不触发自动重连） */
  private manualDisconnect = false;

  constructor(options: WebSocketTransportOptions) {
    super();
    this.options = {
      timeout: 5000,
      ...options
    };
    this.reconnectConfig = {
      ...DEFAULT_RECONNECT_CONFIG,
      ...options.reconnect
    };
  }

  // ─── 状态查询 ──────────────────────────────────────────────

  /** 获取当前连接状态 */
  getState(): WebSocketState {
    return this.state;
  }

  /** 获取当前 WebSocket 实例 */
  getWebSocket(): WebSocket | null {
    return this.ws;
  }

  /** 获取当前重连次数 */
  getReconnectCount(): number {
    return this.reconnectCount;
  }

  /** 获取离线消息队列长度 */
  getQueueSize(): number {
    return this.messageQueue.length;
  }

  // ─── 连接管理 ──────────────────────────────────────────────

  /**
   * 连接 WebSocket 服务器
   */
  connect(): void {
    if (this.state === 'connecting' || this.state === 'connected') {
      console.warn(`[WebSocketTransport] 无法在 ${this.state} 状态下发起连接`);
      return;
    }

    this.manualDisconnect = false;
    this.transitionTo('connecting');
    this.emit('connecting');

    try {
      this.ws = new WebSocket(this.options.url, this.options.protocols);
      this.ws.binaryType = 'arraybuffer';
      this.setupWebSocketListeners();
      this.startConnectionTimeout();
    } catch (error) {
      this.handleConnectionError(error as Error);
    }
  }

  /**
   * 断开 WebSocket 连接
   */
  disconnect(code?: number, reason?: string): void {
    if (this.state === 'idle') return;

    this.manualDisconnect = true;
    this.clearReconnectTimer();
    this.clearConnectionTimeout();

    const disconnectCode = code ?? 1000;
    const disconnectReason = reason ?? 'Normal closure';

    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
          this.ws.close(disconnectCode, disconnectReason);
        }
      } catch (_) {
        // 忽略关闭时的异常
      }
      this.ws = null;
    }

    this.transitionTo('disconnected');
    this.emit('disconnected', disconnectCode, disconnectReason);
  }

  /**
   * 发送数据。如果未连接，则加入消息队列（如启用重连）
   */
  send(data: string | ArrayBuffer | ArrayBufferView | Blob): boolean {
    if (this.state === 'connected' && this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(data);
        return true;
      } catch (error) {
        console.error('[WebSocketTransport] 发送数据失败:', error);
        return false;
      }
    }

    // 连接未就绪时，如果重连启用则缓存消息
    if (this.reconnectConfig.enabled && this.messageQueue.length < this.maxQueueSize) {
      this.messageQueue.push(data);
      return false;
    }

    console.warn('[WebSocketTransport] 无法发送数据: WebSocket 未连接');
    return false;
  }

  // ─── 配置 ──────────────────────────────────────────────────

  /** 更新重连配置 */
  updateReconnectConfig(config: Partial<ReconnectConfig>): void {
    this.reconnectConfig = { ...this.reconnectConfig, ...config };
  }

  /** 设置消息队列最大长度 */
  setMaxQueueSize(size: number): void {
    this.maxQueueSize = size;
    // 如果当前队列超出限制，移除旧消息
    while (this.messageQueue.length > this.maxQueueSize) {
      this.messageQueue.shift();
    }
  }

  /** 清空消息队列 */
  clearMessageQueue(): void {
    this.messageQueue = [];
  }

  // ─── 状态机 ──────────────────────────────────────────────

  /**
   * 状态转换
   */
  private transitionTo(newState: WebSocketState): void {
    const oldState = this.state;
    if (oldState === newState) return;

    // 状态转换合法性校验
    const validTransitions: Record<WebSocketState, WebSocketState[]> = {
      'idle': ['connecting'],
      'connecting': ['connected', 'disconnected'],
      'connected': ['disconnected'],
      'disconnected': ['connecting', 'reconnecting', 'idle'],
      'reconnecting': ['connecting', 'disconnected'],
    };

    if (!validTransitions[oldState]?.includes(newState)) {
      console.warn(`[WebSocketTransport] 非法状态转换: ${oldState} → ${newState}`);
      return;
    }

    this.state = newState;
  }

  // ─── WebSocket 事件处理 ──────────────────────────────────

  private setupWebSocketListeners(): void {
    if (!this.ws) return;

    this.ws.onopen = () => {
      this.clearConnectionTimeout();
      this.transitionTo('connected');

      // 重连成功后重置计数
      if (this.reconnectConfig.resetAfterConnected) {
        this.reconnectCount = 0;
      }

      this.emit('connected');

      // 发送离线队列中的消息
      this.flushMessageQueue();
    };

    this.ws.onmessage = (event: MessageEvent) => {
      const data = event.data;
      // Handle Blob data (when binaryType is not set to 'arraybuffer')
      if (typeof Blob !== 'undefined' && data instanceof Blob) {
        data.arrayBuffer().then((ab: ArrayBuffer) => {
          this.emit('message', ab);
        });
        return;
      }
      this.emit('message', data);
    };

    this.ws.onerror = () => {
      this.clearConnectionTimeout();
      const error = new Error('WebSocket error');
      this.emit('error', error);

      // onerror 之后通常会触发 onclose，在 onclose 中处理状态转换
      // 但如果 ws 处于 CONNECTING 状态，浏览器可能不触发 onclose
      if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
        this.ws = null;
        this.transitionTo('disconnected');
        this.emit('disconnected', 1006, 'WebSocket error');
        this.scheduleReconnect();
      }
    };

    this.ws.onclose = (event: CloseEvent) => {
      this.clearConnectionTimeout();
      this.ws = null;

      if (this.state !== 'disconnected') {
        this.transitionTo('disconnected');
        this.emit('disconnected', event.code, event.reason || 'Connection closed');

        if (!this.manualDisconnect) {
          this.scheduleReconnect();
        }
      }
    };
  }

  private handleConnectionError(error: Error): void {
    this.clearConnectionTimeout();
    this.ws = null;
    this.transitionTo('disconnected');
    this.emit('error', error);
    this.emit('disconnected', 1006, error.message || 'Connection failed');

    if (!this.manualDisconnect) {
      this.scheduleReconnect();
    }
  }

  // ─── 重连机制（指数退避） ──────────────────────────────────

  /**
   * 调度重连（指数退避算法）
   */
  private scheduleReconnect(): void {
    if (!this.reconnectConfig.enabled) return;
    if (this.reconnectCount >= this.reconnectConfig.maxAttempts) {
      this.emit('reconnect-failed');
      return;
    }

    this.transitionTo('reconnecting');
    this.reconnectCount++;

    // 指数退避: delay = min(baseDelay * backoffFactor ^ (attempt - 1), maxDelay)
    const delay = Math.min(
      this.reconnectConfig.baseDelay * Math.pow(this.reconnectConfig.backoffFactor, this.reconnectCount - 1),
      this.reconnectConfig.maxDelay
    );

    console.log(`[WebSocketTransport] 准备第 ${this.reconnectCount}/${this.reconnectConfig.maxAttempts} 次重连，延迟 ${Math.round(delay)}ms`);
    this.emit('reconnecting', this.reconnectCount, this.reconnectConfig.maxAttempts);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      // 重连时需要先转换回可连接的状态
      this.state = 'disconnected'; // 直接设置，跳过校验
      this.connect();
    }, delay);
  }

  /**
   * 发送离线消息队列
   */
  private flushMessageQueue(): void {
    const queue = [...this.messageQueue];
    this.messageQueue = [];

    for (const data of queue) {
      if (!this.send(data)) {
        // 如果发送失败，将剩余消息放回队列
        break;
      }
    }
  }

  // ─── 超时管理 ──────────────────────────────────────────────

  private startConnectionTimeout(): void {
    this.clearConnectionTimeout();
    if (this.options.timeout > 0) {
      this.connectionTimeoutTimer = setTimeout(() => {
        if (this.state === 'connecting') {
          this.handleConnectionError(new Error('Connection timeout'));
        }
      }, this.options.timeout);
    }
  }

  private clearConnectionTimeout(): void {
    if (this.connectionTimeoutTimer) {
      clearTimeout(this.connectionTimeoutTimer);
      this.connectionTimeoutTimer = null;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  // ─── 资源销毁 ──────────────────────────────────────────────

  /**
   * 销毁传输层，释放所有资源
   */
  destroy(): void {
    this.disconnect();
    this.clearReconnectTimer();
    this.clearConnectionTimeout();
    this.clearMessageQueue();
    this.removeAllListeners();
  }
}
