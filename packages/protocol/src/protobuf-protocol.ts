import { MessageProtocol, ProtocolMessage, MessageProtocolOptions } from './message-protocol.js';
import { IEventBus } from '@rangechow/game-events';
import { ProtocolEvents } from './types.js';

/**
 * Protobuf 协议配置选项
 */
export interface ProtobufProtocolOptions extends MessageProtocolOptions {
  /** protobuf 消息类型映射表: messageType -> protobuf 编解码器 */
  messageTypes?: Map<string, ProtobufMessageType>;
}

/**
 * Protobuf 消息类型定义
 */
export interface ProtobufMessageType {
  /** 编码函数 */
  encode: (data: any) => Uint8Array;
  /** 解码函数 */
  decode: (buffer: Uint8Array) => any;
}

/**
 * Protobuf 协议头（固定格式）
 * [1 byte: version][2 bytes: typeLength][N bytes: type][4 bytes: dataLength][M bytes: data]
 */
const PROTOCOL_VERSION = 1;

/**
 * Protobuf 协议实现
 */
export class ProtobufProtocol extends MessageProtocol {
  private messageTypes: Map<string, ProtobufMessageType>;

  constructor(options: ProtobufProtocolOptions = {}, eventBus?: IEventBus<ProtocolEvents>) {
    super({
      ...options,
      format: 'protobuf'
    }, eventBus);
    this.messageTypes = options.messageTypes || new Map();
  }

  registerMessageType(type: string, handler: ProtobufMessageType): void {
    this.messageTypes.set(type, handler);
  }

  unregisterMessageType(type: string): void {
    this.messageTypes.delete(type);
  }

  hasMessageType(type: string): boolean {
    return this.messageTypes.has(type);
  }

  serialize(message: ProtocolMessage): ArrayBuffer {
    try {
      const typeBytes = new TextEncoder().encode(message.type);

      let dataBytes: Uint8Array;
      const handler = this.messageTypes.get(message.type);
      if (handler) {
        dataBytes = handler.encode(message.data);
      } else {
        const envelope = {
          id: message.id,
          data: message.data,
          timestamp: message.timestamp,
          metadata: message.metadata,
        };
        dataBytes = new TextEncoder().encode(JSON.stringify(envelope));
      }

      const totalLength = 1 + 2 + typeBytes.length + 4 + dataBytes.length;
      const buffer = new ArrayBuffer(totalLength);
      const view = new DataView(buffer);
      const uint8 = new Uint8Array(buffer);

      let offset = 0;
      view.setUint8(offset, PROTOCOL_VERSION);
      offset += 1;
      view.setUint16(offset, typeBytes.length);
      offset += 2;
      uint8.set(typeBytes, offset);
      offset += typeBytes.length;
      view.setUint32(offset, dataBytes.length);
      offset += 4;
      uint8.set(dataBytes, offset);

      return buffer;
    } catch (error) {
      throw new Error(`Protobuf 序列化失败: ${(error as Error).message}`);
    }
  }

  deserialize(data: string | ArrayBuffer | Uint8Array): ProtocolMessage {
    let buffer: ArrayBuffer;

    if (data instanceof ArrayBuffer) {
      buffer = data;
    } else if (data instanceof Uint8Array) {
      const tempArray = new Uint8Array(data);
      buffer = tempArray.buffer.slice(tempArray.byteOffset, tempArray.byteOffset + tempArray.byteLength);
    } else if (typeof data === 'string') {
      buffer = new TextEncoder().encode(data).buffer;
    } else {
      throw new Error('Protobuf 反序列化: 输入必须是 ArrayBuffer 或 Uint8Array');
    }

    try {
      const view = new DataView(buffer);
      const uint8 = new Uint8Array(buffer);

      let offset = 0;
      const version = view.getUint8(offset);
      offset += 1;

      if (version !== PROTOCOL_VERSION) {
        throw new Error(`不支持的协议版本: ${version}`);
      }

      const typeLength = view.getUint16(offset);
      offset += 2;
      const typeBytes = uint8.slice(offset, offset + typeLength);
      const type = new TextDecoder().decode(typeBytes);
      offset += typeLength;

      const dataLength = view.getUint32(offset);
      offset += 4;
      const dataBytes = uint8.slice(offset, offset + dataLength);

      let messageData: any;
      let id: string | number | undefined;
      let timestamp: number | undefined;
      let metadata: Record<string, any> | undefined;

      const handler = this.messageTypes.get(type);
      if (handler) {
        messageData = handler.decode(dataBytes);
      } else {
        const jsonStr = new TextDecoder().decode(dataBytes);
        const envelope = JSON.parse(jsonStr);
        id = envelope.id;
        messageData = envelope.data;
        timestamp = envelope.timestamp;
        metadata = envelope.metadata;
      }

      const message: ProtocolMessage = { type };
      if (id !== undefined) message.id = id;
      if (messageData !== undefined) message.data = messageData;
      if (timestamp !== undefined) message.timestamp = timestamp;
      if (metadata !== undefined) message.metadata = metadata;

      return message;
    } catch (error) {
      throw new Error(`Protobuf 反序列化失败: ${(error as Error).message}`);
    }
  }

  getRegisteredTypes(): string[] {
    return Array.from(this.messageTypes.keys());
  }
}
