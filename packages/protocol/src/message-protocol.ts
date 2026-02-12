import { IEventBus } from '@rangechow/game-events';
import { ProtocolMessage, ProtocolEvents, MessageProtocolOptions } from './types.js';

// re-export ProtocolMessage 供子类使用
export type { ProtocolMessage } from './types';
export type { MessageProtocolOptions } from './types';

export abstract class MessageProtocol {
  protected options: MessageProtocolOptions;
  protected format: 'json' | 'text' | 'protobuf';
  protected eventBus?: IEventBus<ProtocolEvents>;

  constructor(options: MessageProtocolOptions = {}, eventBus?: IEventBus<ProtocolEvents>) {
    this.options = {
      format: 'json',
      strictMode: false,
      encoding: 'utf-8',
      ...options
    };
    this.format = this.options.format || 'json';
    this.eventBus = eventBus;
  }

  /**
   * 获取协议格式
   */
  getFormat(): 'json' | 'text' | 'protobuf' {
    return this.format;
  }

  /**
   * 获取协议选项
   */
  getOptions(): MessageProtocolOptions {
    return { ...this.options };
  }

  /**
   * 序列化消息（抽象方法）
   */
  abstract serialize(message: ProtocolMessage): string | ArrayBuffer;

  /**
   * 反序列化消息（抽象方法）
   */
  abstract deserialize(data: string | ArrayBuffer): ProtocolMessage;

  /**
   * 验证消息格式
   */
  validate(message: ProtocolMessage): boolean {
    if (!message || typeof message !== 'object') {
      return false;
    }

    if (!message.type || typeof message.type !== 'string') {
      return false;
    }

    if (this.options.strictMode && message.id !== undefined && typeof message.id !== 'string' && typeof message.id !== 'number') {
      return false;
    }

    return true;
  }

  /**
   * 包装消息（添加ID和时间戳）
   */
  wrap(message: ProtocolMessage): ProtocolMessage {
    const wrapped: ProtocolMessage = {
      ...message,
      timestamp: message.timestamp || Date.now()
    };

    // 如果没有ID，生成一个简单的ID
    if (!wrapped.id) {
      wrapped.id = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    return wrapped;
  }

  /**
   * 序列化并发送消息
   */
  serializeAndEmit(message: ProtocolMessage): string | ArrayBuffer | null {
    try {
      if (!this.validate(message)) {
        throw new Error('Invalid message format');
      }

      const wrappedMessage = this.wrap(message);
      const serialized = this.serialize(wrappedMessage);
      return serialized;
    } catch (error) {
      this.eventBus?.emit('protocol-error', error as Error);
      return null;
    }
  }

  /**
   * 接收并反序列化消息
   */
  receiveAndDeserialize(data: string | ArrayBuffer): ProtocolMessage | null {
    try {
      const message = this.deserialize(data);
      if (this.validate(message)) {
        return message;
      } else {
        throw new Error('Invalid message after deserialization');
      }
    } catch (error) {
      this.eventBus?.emit('protocol-error', error as Error);
      return null;
    }
  }

  /**
   * 创建坐标消息
   */
  createCoordinateMessage(x: number, y: number, additionalData?: any): ProtocolMessage {
    return {
      type: 'click_coordinates',
      data: {
        x,
        y,
        timestamp: Date.now(),
        ...additionalData
      }
    };
  }

  /**
   * 从坐标消息中提取坐标
   */
  extractCoordinates(message: ProtocolMessage): { x: number; y: number } | null {
    if (message.type !== 'click_coordinates') {
      return null;
    }

    const data = message.data;
    if (!data || typeof data.x !== 'number' || typeof data.y !== 'number') {
      return null;
    }

    return { x: data.x, y: data.y };
  }

  /**
   * 销毁资源
   */
  destroy(): void {
    this.eventBus = undefined;
  }
}
