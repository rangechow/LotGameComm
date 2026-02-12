import { WebSocketTransport, WebSocketTransportOptions } from '../transport/websocket-transport.js';
import type { IEventBus, EventCallback } from '@rangechow/game-events';
import type { ProtocolMessage, ProtocolType, IProtocolCodec } from '@rangechow/protocol';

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
  /** 默认超时（毫秒） */
  timeout?: number;
  /** 是否启用日志 */
  enableLogging?: boolean;
  /** 默认重连配置 */
  reconnect?: Partial<ReconnectConfig>;
}

/**
 * 网络模块
 *
 * 薄 Facade 层，通过组合 IEventBus、IProtocolCodec 提供完整的网络通信能力。
 * 协议的创建和管理由 protocol 包负责，NetworkModule 只关注网络连接和消息传输。
 *
 * @example
 * ```ts
 * import { createProtocolAwareNetwork } from '@rangechow/protocol';
 *
 * const net = createProtocolAwareNetwork({ protocol: 'json' });
 * net.on('connected', () => console.log('已连接'));
 * net.on('message', (msg) => console.log('收到消息', msg));
 * net.connect('ws://localhost:8080');
 * ```
 */
export class NetworkModule {
  private transport: WebSocketTransport | null = null;
  private eventBus: IEventBus<NetworkEvents>;
  private codec: IProtocolCodec;

  private connectionState: ConnectionState = 'idle';
  private currentUrl: string = '';
  private currentConnectOptions: ConnectOptions | null = null;
  private timeout: number;
  private enableLogging: boolean;
  private reconnectConfig?: Partial<ReconnectConfig>;

  constructor(config: NetworkModuleConfig) {
    this.eventBus = config.eventBus;
    this.codec = config.codec;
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
   * 发送 protobuf 消息
   *
   * @param message - 通过 protobuf.Type.create() 创建的 Message 实例
   *
   * @example
   * ```ts
   * const MsgType = getMessageType('ClickCoordinateRequest');
   * const msg = MsgType.create();
   * msg.x = 100;
   * msg.y = 200;
   * networkModule.sendMessage(msg);
   * ```
   */
  sendMessage(message: any): boolean {
    if (!this.transport) {
      console.warn('[NetworkModule] 无法发送消息: 未连接');
      return false;
    }

    if (!message || !message.$type || !message.$type.name) {
      console.warn('[NetworkModule] 无法发送消息: message 缺少 $type 信息，请使用 Type.create() 创建消息');
      return false;
    }

    const protocolMessage: ProtocolMessage = { type: message.$type.name, data: message };
    const serialized = this.codec.serializeAndEmit(protocolMessage);
    if (serialized !== null) {
      const sent = this.transport.send(serialized);
      if (sent) {
        this.eventBus.emit('message-sent', protocolMessage);
      }
      return sent;
    }
    return false;
  }

  /**
   * 发送已编码的 pb body bytes（跳过 pb encode/decode）
   *
   * 传入 msgType 和已编码的 protobuf body，由 codec 封装协议帧头后发送。
   * 用于 gateway 跨协议转发场景，避免不必要的 pb 序列化/反序列化。
   *
   * @param msgType - 消息类型 ID
   * @param pbBytes - 已编码的 protobuf body bytes
   */
  sendBytes(msgType: number, pbBytes: Uint8Array): boolean {
    if (!this.transport) {
      console.warn('[NetworkModule] 无法发送数据: 未连接');
      return false;
    }

    const serialized = this.codec.serializeBytes(msgType, pbBytes);
    return this.transport.send(serialized);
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
    const parsed = this.codec.receiveAndDeserialize(rawData);
    if (parsed) {
      this.eventBus.emit('message', parsed);
    } else {
      // Codec could not decode, emit raw-message as fallback
      this.eventBus.emit('raw-message', rawData);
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
