import { MessageProtocol, MessageProtocolOptions } from './message-protocol.js';
import { JsonProtocol, JsonProtocolOptions } from './json-protocol.js';
import { TextProtocol, TextProtocolOptions } from './text-protocol.js';
import { ProtobufProtocol, ProtobufProtocolOptions } from './protobuf-protocol.js';
import { IEventBus } from '@rangechow/game-events';
import { ProtocolType, ProtocolEvents } from './types.js';

export type { ProtocolType } from './types';

export interface ProtocolFactoryOptions {
  defaultProtocol?: ProtocolType;
  fallbackProtocol?: ProtocolType;
  enableLogging?: boolean;
}

export interface ProtocolConfiguration {
  type: ProtocolType;
  options?: MessageProtocolOptions | JsonProtocolOptions | TextProtocolOptions | ProtobufProtocolOptions;
}

/**
 * 协议工厂
 * 负责创建和管理不同类型的消息协议实例
 */
export class ProtocolFactory {
  private defaultProtocol: ProtocolType;
  private fallbackProtocol: ProtocolType;
  private enableLogging: boolean;

  constructor(options: ProtocolFactoryOptions = {}) {
    this.defaultProtocol = options.defaultProtocol || 'json';
    this.fallbackProtocol = options.fallbackProtocol || 'text';
    this.enableLogging = options.enableLogging || false;
  }

  /**
   * 创建协议实例
   */
  createProtocol(config: ProtocolConfiguration | ProtocolType, options?: any, eventBus?: IEventBus<ProtocolEvents>): MessageProtocol {
    const protocolType = typeof config === 'string' ? config : config.type;
    const protocolOptions = typeof config === 'string' ? (options || {}) : (config.options || {});

    try {
      const protocol = this.createProtocolByType(protocolType, protocolOptions, eventBus);

      if (this.enableLogging) {
        console.log(`[ProtocolFactory] 创建 ${protocolType} 协议`);
      }

      return protocol;
    } catch (error) {
      if (this.enableLogging) {
        console.warn(`[ProtocolFactory] 创建 ${protocolType} 协议失败，回退到 ${this.fallbackProtocol}:`, error);
      }

      if (protocolType !== this.fallbackProtocol) {
        return this.createProtocolByType(this.fallbackProtocol, {}, eventBus);
      }

      throw error;
    }
  }

  private createProtocolByType(type: ProtocolType, options: any, eventBus?: IEventBus<ProtocolEvents>): MessageProtocol {
    switch (type) {
      case 'json':
        return new JsonProtocol(options as JsonProtocolOptions, eventBus);
      case 'text':
        return new TextProtocol(options as TextProtocolOptions, eventBus);
      case 'protobuf':
        return new ProtobufProtocol(options as ProtobufProtocolOptions, eventBus);
      default:
        throw new Error(`不支持的协议类型: ${type}`);
    }
  }

  autoSelectProtocol(message: any, availableProtocols: ProtocolType[] = ['json', 'text']): ProtocolType {
    if (typeof message === 'string') return 'text';
    if (typeof message === 'object' && message !== null) {
      if (this.containsBinaryData(message) && availableProtocols.includes('protobuf')) {
        return 'protobuf';
      }
      return 'json';
    }
    return 'json';
  }

  private containsBinaryData(obj: any, visited = new WeakSet()): boolean {
    if (obj === null || obj === undefined) return false;
    if (typeof obj !== 'object') return false;
    if (visited.has(obj)) return false;
    visited.add(obj);

    if (obj instanceof ArrayBuffer || obj instanceof Uint8Array) return true;

    if (Array.isArray(obj)) {
      return obj.some(item => typeof item === 'object' && item !== null && this.containsBinaryData(item, visited));
    }
    if (typeof obj === 'object') {
      for (const key of Object.keys(obj)) {
        if (this.containsBinaryData(obj[key], visited)) return true;
      }
    }
    return false;
  }

  createDefaultProtocol(): MessageProtocol {
    return this.createProtocol(this.defaultProtocol);
  }

  createDebugProtocol(): TextProtocol {
    return new TextProtocol({ delimiter: ' | ', includeTimestamp: true, includeMessageId: true });
  }

  createHighPerformanceJsonProtocol(): JsonProtocol {
    return new JsonProtocol({ prettify: false, circularReferenceHandling: 'omit' });
  }

  getFactoryOptions(): ProtocolFactoryOptions {
    return { defaultProtocol: this.defaultProtocol, fallbackProtocol: this.fallbackProtocol, enableLogging: this.enableLogging };
  }

  setDefaultProtocol(protocol: ProtocolType): void { this.defaultProtocol = protocol; }
  setFallbackProtocol(protocol: ProtocolType): void { this.fallbackProtocol = protocol; }
  setLogging(enabled: boolean): void { this.enableLogging = enabled; }

  isProtocolAvailable(type: ProtocolType): boolean {
    try {
      this.createProtocolByType(type, {});
      return true;
    } catch {
      return false;
    }
  }

  getAvailableProtocols(): ProtocolType[] {
    return (['json', 'text', 'protobuf'] as ProtocolType[]).filter(p => this.isProtocolAvailable(p));
  }
}
