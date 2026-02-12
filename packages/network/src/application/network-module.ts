import { WebSocketTransport, WebSocketTransportOptions } from '../transport/websocket-transport.js';
import { EventEmitter } from '@rangechow/game-events';
import type { IEventBus, EventCallback } from '@rangechow/game-events';
import { ProtocolFactory } from '@rangechow/protocol';
import { MessageProtocol } from '@rangechow/protocol';
import type { ProtocolMessage, ProtocolType, IProtocolCodec } from '@rangechow/protocol';

import type { ProtocolEvents } from '@rangechow/protocol';

import {
  ConnectionState,
  ReconnectConfig,
  ConnectOptions,
  NetworkEvents,
  NetworkModuleConfig,
} from '../types/index.js';

/**
 * 网络模块配置（用于工厂函数的简化选项）
 */
export interface NetworkModuleOptions {
  /** 默认协议类型 */
  protocol?: ProtocolType;
  /** 协议选项 */
  protocolOptions?: Record<string, any>;
  /** 默认重连配置 */
  reconnect?: Partial<ReconnectConfig>;
  /** 默认超时（毫秒） */
  timeout?: number;
  /** 是否启用日志 */
  enableLogging?: boolean;
}

/**
 * 网络模块
 *
 * 薄 Facade 层，通过组合 IEventBus、IAuthProvider、IProtocolCodec 提供完整的网络通信能力。
 * 所有依赖通过构造函数注入，支持灵活替换和独立测试。
 *
 * @example
 * ```ts
 * const net = createNetworkModule({ protocol: 'json' });
 * net.on('connected', () => console.log('已连接'));
 * net.on('message', (msg) => console.log('收到消息', msg));
 * net.connect('ws://localhost:8080');
 * ```
 */
export class NetworkModule {
  private transport: WebSocketTransport | null = null;
  private eventBus: IEventBus<NetworkEvents>;
  private codec: IProtocolCodec;
  private protocolFactory?: ProtocolFactory;

  private connectionState: ConnectionState = 'idle';
  private currentUrl: string = '';
  private currentConnectOptions: ConnectOptions | null = null;
  private timeout: number;
  private enableLogging: boolean;
  private reconnectConfig?: Partial<ReconnectConfig>;

  constructor(config: NetworkModuleConfig) {
    this.eventBus = config.eventBus;
    this.codec = config.codec;
    this.protocolFactory = config.protocolFactory;
    this.timeout = config.timeout || 5000;
    this.enableLogging = config.enableLogging || false;
    this.reconnectConfig = config.reconnect;
  }

  // ─── 事件委托方法 ──────────────────────────────────────────

  /** 订阅事件 */
  on<K extends keyof NetworkEvents>(event: K, callback: EventCallback<NetworkEvents[K]>, scope?: string): void {
    this.eventBus.on(event, callback, scope);
  }

  /** 取消订阅 */
  off<K extends keyof NetworkEvents>(event: K, callback: EventCallback<NetworkEvents[K]>): void {
    this.eventBus.off(event, callback);
  }

  /** 一次性订阅 */
  once<K extends keyof NetworkEvents>(event: K, callback: EventCallback<NetworkEvents[K]>): void {
    this.eventBus.once(event, callback);
  }

  /** 获取事件总线实例 */
  get events(): IEventBus<NetworkEvents> {
    return this.eventBus;
  }

  // ─── 连接管理 ──────────────────────────────────────────────

  /**
   * 连接到 WebSocket 服务器
   */
  connect(url: string, options?: ConnectOptions): void {
    if (this.connectionState === 'connecting' || this.connectionState === 'connected') {
      console.warn(`[NetworkModule] 无法在 ${this.connectionState} 状态下连接`);
      return;
    }

    this.currentUrl = url;
    this.currentConnectOptions = options || null;

    const wsOptions: WebSocketTransportOptions = {
      url,
      timeout: options?.timeout || this.timeout,
      reconnect: options?.reconnect ? {
        enabled: true,
        maxAttempts: 3,
        baseDelay: 2000,
        maxDelay: 30000,
        backoffFactor: 1.5,
        resetAfterConnected: true,
        ...options.reconnect,
      } : {
        enabled: true,
        maxAttempts: 3,
        baseDelay: 2000,
        maxDelay: 30000,
        backoffFactor: 1.5,
        resetAfterConnected: true,
        ...this.reconnectConfig,
      },
    };

    if (this.transport) {
      this.transport.destroy();
    }
    this.transport = new WebSocketTransport(wsOptions);
    this.setupTransportListeners();

    // 如果提供了协议配置，切换协议
    if (options?.protocol && this.protocolFactory) {
      this.switchProtocol(options.protocol, options.protocolOptions);
    }

    this.transport.connect();
  }

  /**
   * 断开连接
   */
  disconnect(code?: number, reason?: string): void {
    if (this.transport) {
      this.transport.disconnect(code, reason);
    }
    this.connectionState = 'idle';
  }

  // ─── 消息发送 ──────────────────────────────────────────────

  /**
   * 发送消息
   */
  sendMessage(type: string, data: any): boolean {
    if (!this.transport) {
      console.warn('[NetworkModule] 无法发送消息: 未连接');
      return false;
    }

    const message: ProtocolMessage = { type, data };
    const serialized = this.codec.serializeAndEmit(message);
    if (serialized !== null) {
      const sent = this.transport.send(serialized);
      if (sent) {
        this.eventBus.emit('message-sent', message);
      }
      return sent;
    }
    return false;
  }

  /**
   * 发送坐标消息
   */
  sendCoordinates(x: number, y: number, additionalData?: any): boolean {
    const message = this.codec.createCoordinateMessage(x, y, additionalData);
    return this.sendMessage(message.type, message.data);
  }

  /**
   * 发送原始二进制数据（跳过 codec 层）
   */
  sendRaw(data: ArrayBuffer | ArrayBufferView): boolean {
    if (!this.transport) {
      console.warn('[NetworkModule] 无法发送原始数据: 未连接');
      return false;
    }
    return this.transport.send(data);
  }

  // ─── 状态查询 ──────────────────────────────────────────────

  getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  isConnected(): boolean {
    return this.connectionState === 'connected';
  }

  getCurrentProtocol(): ProtocolType {
    return this.codec.getFormat();
  }

  // ─── 协议切换 ──────────────────────────────────────────────

  switchProtocol(protocolType: ProtocolType, options?: Record<string, any>): boolean {
    if (!this.protocolFactory) {
      this.eventBus.emit('protocol-error', new Error('协议工厂未配置，无法切换协议'));
      return false;
    }

    try {
      const newProtocol = this.protocolFactory.createProtocol(protocolType, options || {}, this.eventBus as unknown as IEventBus<ProtocolEvents>);
      this.codec.destroy();
      this.codec = newProtocol;
      this.eventBus.emit('protocol-changed', protocolType);
      return true;
    } catch (error) {
      this.eventBus.emit('protocol-error', error as Error);
      return false;
    }
  }

  // ─── 内部事件绑定 ──────────────────────────────────────────

  private setupTransportListeners(): void {
    if (!this.transport) return;

    this.transport.on('connecting', () => {
      this.connectionState = 'connecting';
      this.eventBus.emit('connecting');
    });

    this.transport.on('connected', () => {
      this.connectionState = 'connected';
      this.eventBus.emit('connected');
    });

    this.transport.on('disconnected', (code: number, reason: string) => {
      this.connectionState = 'disconnected';
      this.eventBus.emit('disconnected', code, reason);
    });

    this.transport.on('reconnecting', (attempt: number, maxAttempts: number) => {
      this.connectionState = 'reconnecting';
      this.eventBus.emit('reconnecting', attempt, maxAttempts);
    });

    this.transport.on('reconnect-failed', () => {
      this.eventBus.emit('reconnect-failed');
    });

    this.transport.on('error', (error: Error) => {
      this.eventBus.emit('error', error);
    });

    this.transport.on('message', (rawData: string | ArrayBuffer) => {
      this.handleIncomingMessage(rawData);
    });
  }

  private handleIncomingMessage(rawData: string | ArrayBuffer): void {
    // Emit raw-message for binary data so consumers can handle custom binary protocols
    if (rawData instanceof ArrayBuffer) {
      this.eventBus.emit('raw-message', rawData);
      return;
    }
    const parsed = this.codec.receiveAndDeserialize(rawData);
    if (parsed) {
      this.eventBus.emit('message', parsed);
    }
  }

  // ─── 资源销毁 ──────────────────────────────────────────────

  destroy(): void {
    if (this.transport) {
      this.transport.destroy();
      this.transport = null;
    }
    this.codec.destroy();
    this.eventBus.removeAllListeners();
  }
}

// ─── 工厂函数 ──────────────────────────────────────────────

/**
 * 创建 NetworkModule 的便捷工厂函数
 * 内部组装默认依赖（EventEmitter + ProtocolFactory）
 */
export function createNetworkModule(options: NetworkModuleOptions = {}): NetworkModule {
  const eventBus = new EventEmitter<NetworkEvents>();
  const protocolFactory = new ProtocolFactory({
    defaultProtocol: options.protocol,
    enableLogging: options.enableLogging,
  });
  const codec = protocolFactory.createProtocol(
    options.protocol || 'json',
    options.protocolOptions || {},
    eventBus as unknown as IEventBus<ProtocolEvents>
  );

  return new NetworkModule({
    eventBus,
    codec,
    protocolFactory,
    timeout: options.timeout,
    enableLogging: options.enableLogging,
    reconnect: options.reconnect,
  });
}
