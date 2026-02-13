// ─── 协议类型 ──────────────────────────────────────────────
export type ProtocolType = 'json' | 'text' | 'protobuf';

import type { IEventBus } from '@rangechow/game-events';

// ─── 协议消息结构 ──────────────────────────────────────────
export interface ProtocolMessage {
  id?: string | number;
  type: string;
  data?: any;
  timestamp?: number;
  metadata?: Record<string, any>;
  /** 命令码 (uint32) */
  msgCmd?: number;
  /** 请求/响应关联 ID (uint32) */
  msgId?: number;
  /** 消息方向标志 (MsgKind) */
  flag?: number;
}

// ─── 协议编解码接口 ──────────────────────────────────────────
/**
 * 协议编解码能力抽象接口
 * MessageProtocol 子类是其默认实现
 */
export interface IProtocolCodec {
  serialize(message: ProtocolMessage): string | ArrayBuffer;
  deserialize(data: string | ArrayBuffer): ProtocolMessage;
  validate(message: ProtocolMessage): boolean;
  wrap(message: ProtocolMessage): ProtocolMessage;
  serializeAndEmit(message: ProtocolMessage): string | ArrayBuffer | null;
  receiveAndDeserialize(data: string | ArrayBuffer): ProtocolMessage | null;
  getFormat(): ProtocolType;
  serializeBytes(msgCmd: number, pbBytes: Uint8Array, msgId?: number, flag?: number): string | ArrayBuffer;
  destroy(): void;
}

// ─── 协议选项 ──────────────────────────────────────────────
export interface MessageProtocolOptions {
  format?: 'json' | 'text' | 'protobuf';
  strictMode?: boolean;
  encoding?: string;
}

// ─── 协议事件接口 ──────────────────────────────────────────
/**
 * 协议模块专属事件定义
 */
export interface ProtocolEvents {
  'protocol-changed': (protocol: string) => void;
  'protocol-error': (error: Error) => void;
}

// ─── 协议工厂接口 ──────────────────────────────────────────
/**
 * 协议工厂接口
 * 定义创建和管理协议实例的抽象契约
 */
export interface IProtocolFactory {
  /**
   * 创建协议实例
   */
  createProtocol(
    type: ProtocolType,
    options: Record<string, any>,
    eventBus?: IEventBus<ProtocolEvents>
  ): IProtocolCodec;

  /**
   * 获取当前默认协议类型
   */
  getDefaultProtocol(): ProtocolType;

  /**
   * 设置默认协议类型
   */
  setDefaultProtocol(type: ProtocolType): void;

  /**
   * 获取可用的协议类型列表
   */
  getAvailableProtocols(): ProtocolType[];
}
