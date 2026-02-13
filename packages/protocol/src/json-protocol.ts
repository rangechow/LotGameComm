// JsonProtocol - JSON 格式消息协议实现
import { MessageProtocol, ProtocolMessage, MessageProtocolOptions } from './message-protocol.js';
import { IEventBus } from '@rangechow/game-events';
import { ProtocolEvents } from './types.js';

export interface JsonProtocolOptions extends MessageProtocolOptions {
  prettify?: boolean;
  circularReferenceHandling?: 'error' | 'omit' | 'ignore';
}

export class JsonProtocol extends MessageProtocol {
  private prettify: boolean;
  private circularReferenceHandling: 'error' | 'omit' | 'ignore';

  constructor(options: JsonProtocolOptions = {}, eventBus?: IEventBus<ProtocolEvents>) {
    super({
      ...options,
      format: 'json'
    }, eventBus);

    const jsonOptions: JsonProtocolOptions = {
      prettify: false,
      circularReferenceHandling: 'error',
      ...options
    };

    this.prettify = jsonOptions.prettify || false;
    this.circularReferenceHandling = jsonOptions.circularReferenceHandling || 'error';
  }

  /**
   * 序列化消息为JSON字符串
   */
  serialize(message: ProtocolMessage): string {
    try {
      const clonedMessage = this.deepClone(message);
      const jsonString = this.prettify 
        ? JSON.stringify(clonedMessage, null, 2)
        : JSON.stringify(clonedMessage);

      return jsonString;
    } catch (error) {
      if (error instanceof TypeError && error.message.includes('circular')) {
        switch (this.circularReferenceHandling) {
          case 'omit':
            return this.serializeWithoutCircularReferences(message);
          case 'ignore':
            try {
              const simpleCopy = {
                id: message.id,
                type: message.type,
                data: message.data && typeof message.data === 'object' ? { ...message.data } : message.data,
                timestamp: message.timestamp
              };
              return JSON.stringify(simpleCopy);
            } catch (fallbackError) {
              throw new Error('Failed to serialize message even with fallback');
            }
          default:
            throw new Error(`Circular reference detected: ${error.message}`);
        }
      }
      throw error;
    }
  }

  /**
   * 反序列化JSON字符串为消息
   */
  deserialize(data: string | ArrayBuffer | Uint8Array): ProtocolMessage {
    let jsonString: string;

    if (data instanceof ArrayBuffer) {
      const decoder = new TextDecoder(this.options.encoding || 'utf-8');
      jsonString = decoder.decode(data);
    } else if (data instanceof Uint8Array) {
      const decoder = new TextDecoder(this.options.encoding || 'utf-8');
      jsonString = decoder.decode(data);
    } else if (typeof data === 'string') {
      jsonString = data;
    } else {
      throw new Error('Input must be a string or ArrayBuffer or Uint8Array');
    }

    try {
      const parsed = JSON.parse(jsonString);
      
      if (typeof parsed !== 'object' || parsed === null) {
        throw new Error('Parsed JSON is not an object');
      }

      if (this.options.strictMode) {
        return this.strictDeserialize(parsed);
      }

      return parsed as ProtocolMessage;
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error('Invalid JSON format');
      }
      throw error;
    }
  }

  private deepClone<T>(obj: T, seen = new WeakSet()): T {
    if (obj === null || typeof obj !== 'object') {
      return obj;
    }

    if (seen.has(obj as object)) {
      switch (this.circularReferenceHandling) {
        case 'ignore':
          return undefined as T;
        case 'omit':
          return '[Circular]' as T;
        case 'error':
          throw new TypeError('Circular reference detected');
      }
    }

    seen.add(obj as object);

    if (Array.isArray(obj)) {
      const arrCopy: any[] = [];
      for (let i = 0; i < obj.length; i++) {
        arrCopy[i] = this.deepClone(obj[i], seen);
      }
      return arrCopy as T;
    }

    if (obj instanceof Date) {
      return new Date(obj.getTime()) as T;
    }

    const objCopy: Record<string, any> = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        objCopy[key] = this.deepClone((obj as any)[key], seen);
      }
    }

    return objCopy as T;
  }

  private serializeWithoutCircularReferences(message: ProtocolMessage): string {
    const simpleCopy: any = {
      id: message.id,
      type: message.type,
      timestamp: message.timestamp
    };

    if (message.data) {
      if (typeof message.data === 'object' && message.data !== null) {
        const dataCopy: Record<string, any> = {};
        for (const key in message.data) {
          const value = (message.data as any)[key];
          if (typeof value === 'string' || 
              typeof value === 'number' || 
              typeof value === 'boolean' || 
              value === null) {
            dataCopy[key] = value;
          } else if (Array.isArray(value)) {
            dataCopy[key] = value.map(item => 
              (typeof item === 'string' || 
               typeof item === 'number' || 
               typeof item === 'boolean' || 
               item === null) ? item : '[Complex Object]'
            );
          } else if (typeof value === 'object') {
            dataCopy[key] = '[Object]';
          }
        }
        simpleCopy.data = dataCopy;
      } else {
        simpleCopy.data = message.data;
      }
    }

    if (message.metadata) {
      simpleCopy.metadata = '[Object]';
    }

    return JSON.stringify(simpleCopy);
  }

  private strictDeserialize(parsed: any): ProtocolMessage {
    const message: ProtocolMessage = {
      type: ''
    };

    if (typeof parsed.type === 'string') {
      message.type = parsed.type;
    } else {
      throw new Error('Missing or invalid message type');
    }

    if (parsed.id !== undefined) {
      if (typeof parsed.id === 'string' || typeof parsed.id === 'number') {
        message.id = parsed.id;
      } else {
        throw new Error('Invalid message ID type');
      }
    }

    if (parsed.timestamp !== undefined) {
      if (typeof parsed.timestamp === 'number') {
        message.timestamp = parsed.timestamp;
      } else {
        throw new Error('Invalid timestamp type');
      }
    }

    if (parsed.data !== undefined) {
      message.data = parsed.data;
    }

    if (parsed.metadata !== undefined && typeof parsed.metadata === 'object') {
      message.metadata = parsed.metadata;
    }

    return message;
  }

  serializeBytes(_msgCmd: number, _pbBytes: Uint8Array, _msgId?: number, _flag?: number): string | ArrayBuffer {
    throw new Error('[JsonProtocol] serializeBytes is not supported for JSON protocol');
  }

  getJsonOptions(): JsonProtocolOptions {
    return {
      ...this.options,
      prettify: this.prettify,
      circularReferenceHandling: this.circularReferenceHandling
    } as JsonProtocolOptions;
  }

  setPrettify(enabled: boolean): void {
    this.prettify = enabled;
  }

  setCircularReferenceHandling(mode: 'error' | 'omit' | 'ignore'): void {
    this.circularReferenceHandling = mode;
  }
}
