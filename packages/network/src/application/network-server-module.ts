/**
 * NetworkServerModule - 服务端网络应用层
 *
 * 封装 IServerTransport + IProtocolCodec + IEventBus，
 * 提供 listen/sendTo/broadcast/onMessage 等服务端 API。
 */

import type { IEventBus, EventCallback } from '@rangechow/game-events';
import type { ProtocolMessage, IProtocolCodec } from '@rangechow/protocol';
import type { IServerTransport, ServerTransportEvents } from '../transport/transport-interface.js';

// MsgKind constants (matching ws-codec.ts MsgKind enum values)
const MSG_KIND_RESPONSE = 0x01;
const MSG_KIND_PUSH = 0x02;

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
 * 服务端网络模块配置
 */
export interface NetworkServerModuleConfig {
  transport: IServerTransport;
  codec: IProtocolCodec;
  eventBus: IEventBus<ServerTransportEvents>;
}

/**
 * 消息处理器类型
 */
export type ServerMessageHandler = (connectionId: string, msgId: number, payload: any) => void;

/**
 * 服务端网络模块
 */
export class NetworkServerModule {
  private transport: IServerTransport;
  private codec: IProtocolCodec;
  private eventBus: IEventBus<ServerTransportEvents>;
  private messageHandlers: Map<number, ServerMessageHandler> = new Map();

  constructor(config: NetworkServerModuleConfig) {
    this.transport = config.transport;
    this.codec = config.codec;
    this.eventBus = config.eventBus;
    this.setupTransportListeners();
  }

  // ─── 事件委托 ──────────────────────────────────────────────

  on<K extends keyof ServerTransportEvents>(event: K, callback: EventCallback<ServerTransportEvents[K]>, scope?: string): void {
    this.eventBus.on(event, callback, scope);
  }

  off<K extends keyof ServerTransportEvents>(event: K, callback: EventCallback<ServerTransportEvents[K]>): void {
    this.eventBus.off(event, callback);
  }

  once<K extends keyof ServerTransportEvents>(event: K, callback: EventCallback<ServerTransportEvents[K]>): void {
    this.eventBus.once(event, callback);
  }

  // ─── 服务器生命周期 ────────────────────────────────────────

  /**
   * 监听端口
   */
  async listen(port: number, host?: string): Promise<void> {
    return this.transport.listen(port, host);
  }

  /**
   * 关闭服务器
   */
  async close(): Promise<void> {
    this.messageHandlers.clear();
    return this.transport.close();
  }

  /**
   * 销毁模块
   */
  destroy(): void {
    this.messageHandlers.clear();
    this.transport.destroy();
    this.codec.destroy();
    this.eventBus.removeAllListeners();
  }

  // ─── 消息发送 ──────────────────────────────────────────────

  /**
   * 向指定连接发送消息
   *
   * @param connectionId - 目标连接 ID
   * @param msgCmd - 命令码
   * @param data - protobuf.Message 实例或普通数据
   * @param msgId - 请求/响应关联 ID（响应时回填请求的 msgId）
   */
  sendTo(connectionId: string, msgCmd: number, data: any, msgId?: number): boolean {
    const messageName = data ? resolveMessageName(data) : null;
    const flag = (msgId !== undefined && msgId > 0) ? MSG_KIND_RESPONSE : MSG_KIND_PUSH;

    const protocolMessage: ProtocolMessage = {
      type: messageName || '',
      data,
      flag,
      msgCmd,
      msgId: msgId ?? 0,
    };

    const serialized = this.codec.serializeAndEmit(protocolMessage);
    if (serialized !== null) {
      return this.transport.send(connectionId, serialized);
    }
    return false;
  }

  /**
   * 向所有连接广播消息 (Push)
   *
   * @param msgCmd - 命令码
   * @param data - protobuf.Message 实例或普通数据
   * @param excludeConnectionIds - 排除的连接 ID 列表
   */
  broadcast(msgCmd: number, data: any, excludeConnectionIds?: string[]): void {
    const messageName = data ? resolveMessageName(data) : null;
    const protocolMessage: ProtocolMessage = {
      type: messageName || '',
      data,
      flag: MSG_KIND_PUSH,
      msgCmd,
      msgId: 0,
    };

    const serialized = this.codec.serializeAndEmit(protocolMessage);
    if (serialized === null) return;

    const excludeSet = excludeConnectionIds ? new Set(excludeConnectionIds) : null;
    const connections = this.transport.getConnections();

    for (const connId of connections) {
      if (excludeSet && excludeSet.has(connId)) continue;
      this.transport.send(connId, serialized);
    }
  }

  /**
   * 注册消息处理器
   *
   * @param msgCmd - 命令码
   * @param handler - 处理器函数 (connectionId, msgId, payload) => void
   */
  onMessage(msgCmd: number, handler: ServerMessageHandler): void {
    this.messageHandlers.set(msgCmd, handler);
  }

  /**
   * 取消注册消息处理器
   */
  offMessage(msgCmd: number): void {
    this.messageHandlers.delete(msgCmd);
  }

  /**
   * 获取所有活跃连接
   */
  getConnections(): string[] {
    return this.transport.getConnections();
  }

  /**
   * 断开指定连接
   */
  disconnectClient(connectionId: string, code?: number, reason?: string): void {
    this.transport.disconnect(connectionId, code, reason);
  }

  // ─── 内部 ──────────────────────────────────────────────────

  private setupTransportListeners(): void {
    this.transport.on('listening', () => {
      this.eventBus.emit('listening');
    });

    this.transport.on('connection', (connectionId: string) => {
      this.eventBus.emit('connection', connectionId);
    });

    this.transport.on('disconnection', (connectionId: string, code: number, reason: string) => {
      this.eventBus.emit('disconnection', connectionId, code, reason);
    });

    this.transport.on('error', (error: Error) => {
      this.eventBus.emit('error', error);
    });

    this.transport.on('message', (connectionId: string, rawData: string | ArrayBuffer) => {
      this.handleIncomingMessage(connectionId, rawData);
    });
  }

  private handleIncomingMessage(connectionId: string, rawData: string | ArrayBuffer): void {
    const parsed = this.codec.receiveAndDeserialize(rawData);
    if (!parsed) return;

    const msgCmd = parsed.msgCmd;
    if (msgCmd === undefined) return;

    const handler = this.messageHandlers.get(msgCmd);
    if (handler) {
      handler(connectionId, parsed.msgId ?? 0, parsed.data);
    }
  }
}
