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
  /** 默认请求超时（毫秒），0 表示无超时 */
  requestTimeout?: number;
}

/**
 * 待处理的请求
 */
interface PendingRequest {
  resolve: (value: any) => void;
  reject: (reason: any) => void;
  timer: ReturnType<typeof setTimeout> | null;
}

// MsgKind constants (matching ws-codec.ts MsgKind enum values)
const MSG_KIND_REQUEST = 0x00;
const MSG_KIND_RESPONSE = 0x01;

/**
 * 从消息对象中提取消息短名称
 * 支持 protobuf-es ($typeName: 'pkg.MessageName') 和 protobufjs ($type.name) 两种格式
 */
function resolveMessageName(message: any): string | null {
  // protobuf-es: $typeName = 'netdemomsg.ClickCoordinateRequest'
  if (message.$typeName && typeof message.$typeName === 'string') {
    const parts = message.$typeName.split('.');
    return parts[parts.length - 1];
  }
  // protobufjs legacy: $type.name
  if (message.$type && message.$type.name) {
    return message.$type.name;
  }
  return null;
}

/**
 * 网络模块
 *
 * 薄 Facade 层，通过组合 IEventBus、IProtocolCodec 提供完整的网络通信能力。
 * 支持 Promise-based request/response 模式，通过 msgId 关联请求和回包。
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

  /** msgId 自增计数器 (uint32, 跳过 0) */
  private nextMsgId: number = 1;
  /** 待处理请求 Map<msgId, PendingRequest> */
  private pendingRequests: Map<number, PendingRequest> = new Map();
  /** 默认请求超时 */
  private requestTimeout: number;

  constructor(config: NetworkModuleConfig) {
    this.eventBus = config.eventBus;
    this.codec = config.codec;
    this.timeout = config.timeout || 5000;
    this.enableLogging = config.enableLogging || false;
    this.reconnectConfig = config.reconnect;
    this.requestTimeout = (config as any).requestTimeout || 0;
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
    // Reject all pending requests
    this.rejectAllPending(new Error('Disconnected'));
  }

  // ─── 消息发送 ──────────────────────────────────────────────

  /**
   * 发送 protobuf 消息
   *
   * @param message - 通过 create(Schema, data) 创建的 protobuf-es Message 实例
   * @param flag - 消息方向标志 (MsgKind)
   * @param msgId - 请求/响应关联 ID
   */
  sendMessage(message: any, flag?: number, msgId?: number): boolean {
    if (!this.transport) {
      console.warn('[NetworkModule] 无法发送消息: 未连接');
      return false;
    }

    const messageName = message ? resolveMessageName(message) : null;
    if (!messageName) {
      console.warn('[NetworkModule] 无法发送消息: message 缺少类型信息，请使用 create(Schema, data) 创建消息');
      return false;
    }

    const protocolMessage: ProtocolMessage = {
      type: messageName,
      data: message,
      flag,
      msgId,
    };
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
   * @param msgCmd - 命令码
   * @param pbBytes - 已编码的 protobuf body bytes
   * @param msgId - 请求/响应关联 ID
   * @param flag - 消息方向标志 (MsgKind)
   */
  sendBytes(msgCmd: number, pbBytes: Uint8Array, msgId?: number, flag?: number): boolean {
    if (!this.transport) {
      console.warn('[NetworkModule] 无法发送数据: 未连接');
      return false;
    }

    const serialized = this.codec.serializeBytes(msgCmd, pbBytes, msgId, flag);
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

  // ─── Request/Response 关联 ──────────────────────────────────

  /**
   * 发送请求并等待响应
   *
   * @param msgCmd - 请求的命令码 (msgCmd)
   * @param data - protobuf.Message 实例或 ProtocolMessage 数据
   * @param timeout - 超时时间（毫秒），0 或 undefined 表示使用默认值
   * @returns Promise 在收到匹配 msgId 的 Response 时 resolve
   */
  request<TResp = any>(msgCmd: number, data: any, timeout?: number): Promise<TResp> {
    return new Promise<TResp>((resolve, reject) => {
      if (!this.transport || this.connectionState !== 'connected') {
        reject(new Error('[NetworkModule] 无法发送请求: 未连接'));
        return;
      }

      const msgId = this.allocateMsgId();
      const effectiveTimeout = timeout ?? this.requestTimeout;

      // Set up timeout
      let timer: ReturnType<typeof setTimeout> | null = null;
      if (effectiveTimeout > 0) {
        timer = setTimeout(() => {
          const pending = this.pendingRequests.get(msgId);
          if (pending) {
            this.pendingRequests.delete(msgId);
            reject(new Error(`[NetworkModule] 请求超时: msgId=${msgId}, msgCmd=0x${msgCmd.toString(16)}, timeout=${effectiveTimeout}ms`));
          }
        }, effectiveTimeout);
      }

      // Store pending request
      this.pendingRequests.set(msgId, { resolve, reject, timer });

      // Build and send ProtocolMessage
      const messageName = data ? resolveMessageName(data) : null;
      const protocolMessage: ProtocolMessage = {
        type: messageName || '',
        data,
        flag: MSG_KIND_REQUEST,
        msgCmd,
        msgId,
      };

      const serialized = this.codec.serializeAndEmit(protocolMessage);
      if (serialized !== null) {
        const sent = this.transport.send(serialized);
        if (sent) {
          this.eventBus.emit('message-sent', protocolMessage);
        } else {
          // Send failed, clean up
          this.cleanupPending(msgId);
          reject(new Error(`[NetworkModule] 发送请求失败: msgId=${msgId}`));
        }
      } else {
        // Serialize failed, clean up
        this.cleanupPending(msgId);
        reject(new Error(`[NetworkModule] 序列化请求失败: msgCmd=0x${msgCmd.toString(16)}`));
      }
    });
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

  // ─── 内部方法 ──────────────────────────────────────────────

  /**
   * 分配 msgId (uint32, 跳过 0)
   */
  private allocateMsgId(): number {
    const id = this.nextMsgId;
    this.nextMsgId = this.nextMsgId >= 0xFFFFFFFF ? 1 : this.nextMsgId + 1;
    return id;
  }

  /**
   * 清理待处理请求
   */
  private cleanupPending(msgId: number): void {
    const pending = this.pendingRequests.get(msgId);
    if (pending) {
      if (pending.timer) {
        clearTimeout(pending.timer);
      }
      this.pendingRequests.delete(msgId);
    }
  }

  /**
   * 拒绝所有待处理请求
   */
  private rejectAllPending(error: Error): void {
    for (const [msgId, pending] of this.pendingRequests) {
      if (pending.timer) {
        clearTimeout(pending.timer);
      }
      pending.reject(error);
    }
    this.pendingRequests.clear();
  }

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
      // Reject all pending requests on disconnect
      this.rejectAllPending(new Error(`Disconnected: ${code} ${reason}`));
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
      // Check if this is a Response that matches a pending request
      if (parsed.flag === MSG_KIND_RESPONSE && parsed.msgId && parsed.msgId > 0) {
        const pending = this.pendingRequests.get(parsed.msgId);
        if (pending) {
          this.cleanupPending(parsed.msgId);
          pending.resolve(parsed.data);
        } else {
          console.warn(`[NetworkModule] 收到未知 msgId 的响应: msgId=${parsed.msgId}`);
        }
      }
      // Always emit the message event
      this.eventBus.emit('message', parsed);
    } else {
      // Codec could not decode, emit raw-message as fallback
      this.eventBus.emit('raw-message', rawData);
    }
  }

  // ─── 资源销毁 ──────────────────────────────────────────────

  destroy(): void {
    this.rejectAllPending(new Error('NetworkModule destroyed'));
    if (this.transport) {
      this.transport.destroy();
      this.transport = null;
    }
    this.codec.destroy();
    this.eventBus.removeAllListeners();
  }
}
