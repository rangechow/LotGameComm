// ─── 协议类型 ──────────────────────────────────────────────
export type ProtocolType = 'json' | 'text' | 'protobuf';

// ─── 协议消息结构 ──────────────────────────────────────────
export interface ProtocolMessage {
  id?: string | number;
  type: string;
  data?: any;
  timestamp?: number;
  metadata?: Record<string, any>;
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
  createCoordinateMessage(x: number, y: number, additionalData?: any): ProtocolMessage;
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
