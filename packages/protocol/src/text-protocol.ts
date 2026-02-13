import { MessageProtocol, ProtocolMessage, MessageProtocolOptions } from './message-protocol.js';
import { IEventBus } from '@rangechow/game-events';
import { ProtocolEvents } from './types.js';

export interface TextProtocolOptions extends MessageProtocolOptions {
  delimiter?: string;
  includeTimestamp?: boolean;
  includeMessageId?: boolean;
}

export class TextProtocol extends MessageProtocol {
  private delimiter: string;
  private includeTimestamp: boolean;
  private includeMessageId: boolean;
  private static readonly DEFAULT_DELIMITER = '|';

  constructor(options: TextProtocolOptions = {}, eventBus?: IEventBus<ProtocolEvents>) {
    super({
      ...options,
      format: 'text'
    }, eventBus);

    const textOptions: TextProtocolOptions = {
      delimiter: TextProtocol.DEFAULT_DELIMITER,
      includeTimestamp: true,
      includeMessageId: true,
      ...options
    };

    this.delimiter = textOptions.delimiter || TextProtocol.DEFAULT_DELIMITER;
    this.includeTimestamp = textOptions.includeTimestamp !== undefined ? textOptions.includeTimestamp : true;
    this.includeMessageId = textOptions.includeMessageId !== undefined ? textOptions.includeMessageId : true;
  }

  serialize(message: ProtocolMessage): string {
    const parts: string[] = [];

    if (this.includeMessageId && message.id !== undefined) {
      parts.push(`ID:${message.id}`);
    }

    parts.push(`TYPE:${message.type}`);

    if (this.includeTimestamp) {
      const timestamp = message.timestamp || Date.now();
      parts.push(`TS:${timestamp}`);
    }

    if (message.data !== undefined) {
      if (typeof message.data === 'string') {
        parts.push(`DATA:${this.escapeString(message.data)}`);
      } else if (typeof message.data === 'number' || typeof message.data === 'boolean') {
        parts.push(`DATA:${message.data}`);
      } else if (message.data === null) {
        parts.push('DATA:null');
      } else if (typeof message.data === 'object') {
        try {
          const jsonString = JSON.stringify(message.data);
          parts.push(`DATA:${this.escapeString(jsonString)}`);
        } catch (error) {
          parts.push('DATA:[Object]');
        }
      }
    }

    return parts.join(this.delimiter);
  }

  deserialize(data: string | ArrayBuffer | Uint8Array): ProtocolMessage {
    let textString: string;

    if (data instanceof ArrayBuffer) {
      const decoder = new TextDecoder(this.options.encoding || 'utf-8');
      textString = decoder.decode(data);
    } else if (data instanceof Uint8Array) {
      const decoder = new TextDecoder(this.options.encoding || 'utf-8');
      textString = decoder.decode(data);
    } else if (typeof data === 'string') {
      textString = data;
    } else {
      throw new Error('Input must be a string or ArrayBuffer or Uint8Array');
    }

    const parts = this.splitByDelimiter(textString);
    const message: ProtocolMessage = {
      type: ''
    };

    for (const part of parts) {
      const match = part.match(/^([A-Z]+):(.+)$/);
      if (!match) {
        if (this.options.strictMode) {
          throw new Error(`Invalid format in part: ${part}`);
        }
        continue;
      }

      const [_, key, value] = match;
      const unescapedValue = this.unescapeString(value);

      switch (key) {
        case 'ID':
          message.id = this.parseId(unescapedValue);
          break;
        case 'TYPE':
          message.type = unescapedValue;
          break;
        case 'TS':
          const timestamp = parseInt(unescapedValue, 10);
          if (!isNaN(timestamp)) {
            message.timestamp = timestamp;
          }
          break;
        case 'DATA':
          message.data = this.parseData(unescapedValue);
          break;
        default:
          if (this.options.strictMode) {
            throw new Error(`Unknown key: ${key}`);
          }
      }
    }

    if (!message.type) {
      throw new Error('Missing message type');
    }

    return message;
  }

  private escapeString(str: string): string {
    let result = str.replace(/\\/g, '\\\\');
    const escapedDelimiterRegex = this.delimiter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    result = result.replace(new RegExp(escapedDelimiterRegex, 'g'), `\\${this.delimiter}`);
    result = result.replace(/\n/g, '\\n');
    result = result.replace(/\r/g, '\\r');
    result = result.replace(/\t/g, '\\t');
    return result;
  }

  private unescapeString(str: string): string {
    let result = str;
    const escapedDelimiterRegex = ('\\\\' + this.delimiter).replace(/[.*+?^${}()|[\]]/g, '\\$&');
    result = result.replace(new RegExp(escapedDelimiterRegex, 'g'), this.delimiter);
    result = result.replace(/\\n/g, '\n');
    result = result.replace(/\\r/g, '\r');
    result = result.replace(/\\t/g, '\t');
    result = result.replace(/\\\\/g, '\\');
    return result;
  }

  private splitByDelimiter(str: string): string[] {
    const parts: string[] = [];
    let current = '';
    let i = 0;

    while (i < str.length) {
      if (str[i] === '\\' && i + 1 < str.length) {
        current += str[i] + str[i + 1];
        i += 2;
        continue;
      }

      if (str.substring(i, i + this.delimiter.length) === this.delimiter) {
        parts.push(current);
        current = '';
        i += this.delimiter.length;
        continue;
      }

      current += str[i];
      i++;
    }

    if (current.length > 0) {
      parts.push(current);
    }

    return parts;
  }

  private parseId(value: string): string | number {
    const numValue = parseInt(value, 10);
    if (!isNaN(numValue) && numValue.toString() === value) {
      return numValue;
    }
    return value;
  }

  private parseData(value: string): any {
    if (value === 'null') {
      return null;
    }

    if (value === '[Object]') {
      return { _type: 'complex_object' };
    }

    const numValue = parseFloat(value);
    if (!isNaN(numValue) && numValue.toString() === value) {
      return numValue;
    }

    if (value.toLowerCase() === 'true') {
      return true;
    }
    if (value.toLowerCase() === 'false') {
      return false;
    }

    if (value.startsWith('{') || value.startsWith('[')) {
      try {
        return JSON.parse(value);
      } catch (error) {
        // 如果不是有效的JSON，作为字符串返回
      }
    }

    return value;
  }

  serializeBytes(_msgCmd: number, _pbBytes: Uint8Array, _msgId?: number, _flag?: number): string | ArrayBuffer {
    throw new Error('[TextProtocol] serializeBytes is not supported for text protocol');
  }

  createSimpleCoordinateText(x: number, y: number): string {
    return this.serialize({
      type: 'click',
      data: { x, y }
    });
  }

  extractSimpleCoordinates(text: string): { x: number; y: number } | null {
    const match = text.match(/x=([\d.]+),y=([\d.]+)/);
    if (match) {
      return {
        x: parseFloat(match[1]),
        y: parseFloat(match[2])
      };
    }
    return null;
  }

  getTextOptions(): TextProtocolOptions {
    return {
      ...this.options,
      delimiter: this.delimiter,
      includeTimestamp: this.includeTimestamp,
      includeMessageId: this.includeMessageId
    } as TextProtocolOptions;
  }

  setDelimiter(delimiter: string): void {
    this.delimiter = delimiter;
  }

  setIncludeTimestamp(enabled: boolean): void {
    this.includeTimestamp = enabled;
  }

  setIncludeMessageId(enabled: boolean): void {
    this.includeMessageId = enabled;
  }
}
