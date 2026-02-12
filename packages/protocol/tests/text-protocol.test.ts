import { TextProtocol } from '../src/text-protocol';
import { EventEmitter } from '@rangechow/game-events';
import { ProtocolEvents } from '../src/types';

describe('TextProtocol', () => {
  let textProtocol: TextProtocol;
  let eventBus: EventEmitter<ProtocolEvents>;

  beforeEach(() => {
    eventBus = new EventEmitter<ProtocolEvents>();
    textProtocol = new TextProtocol({}, eventBus);
  });

  afterEach(() => {
    textProtocol.destroy();
  });

  describe('constructor', () => {
    test('should initialize with default options', () => {
      expect(textProtocol.getFormat()).toBe('text');
      expect(textProtocol.getTextOptions().delimiter).toBe('|');
      expect(textProtocol.getTextOptions().includeTimestamp).toBe(true);
      expect(textProtocol.getTextOptions().includeMessageId).toBe(true);
    });

    test('should merge provided options with defaults', () => {
      const customProtocol = new TextProtocol({
        delimiter: ';',
        includeTimestamp: false,
        includeMessageId: false
      });
      
      expect(customProtocol.getTextOptions().delimiter).toBe(';');
      expect(customProtocol.getTextOptions().includeTimestamp).toBe(false);
      expect(customProtocol.getTextOptions().includeMessageId).toBe(false);
      customProtocol.destroy();
    });
  });

  describe('serialize', () => {
    test('should serialize simple message to text string', () => {
      const message = {
        id: 'test-123',
        type: 'test_message',
        data: { foo: 'bar', count: 42 },
        timestamp: 1234567890
      };

      const result = textProtocol.serialize(message);
      expect(typeof result).toBe('string');
      
      // 验证格式：ID:test-123|TYPE:test_message|TS:1234567890|DATA:{"foo":"bar","count":42}
      expect(result).toContain('ID:test-123');
      expect(result).toContain('TYPE:test_message');
      expect(result).toContain('TS:1234567890');
      expect(result).toContain('DATA:{"foo":"bar","count":42}');
      expect(result.split('|').length).toBe(4);
    });

    test('should serialize without ID and timestamp when disabled', () => {
      const noIdNoTimestampProtocol = new TextProtocol({
        includeMessageId: false,
        includeTimestamp: false
      });

      const message = {
        type: 'simple',
        data: 'hello'
      };

      const result = noIdNoTimestampProtocol.serialize(message);
      expect(result).toBe('TYPE:simple|DATA:hello');
      noIdNoTimestampProtocol.destroy();
    });

    test('should handle string data', () => {
      const message = {
        type: 'string_test',
        data: 'Hello, World!'
      };

      const result = textProtocol.serialize(message);
      expect(result).toContain('DATA:Hello, World!');
    });

    test('should handle number data', () => {
      const message = {
        type: 'number_test',
        data: 3.14159
      };

      const result = textProtocol.serialize(message);
      expect(result).toContain('DATA:3.14159');
    });

    test('should handle boolean data', () => {
      const message = {
        type: 'bool_test',
        data: true
      };

      const result = textProtocol.serialize(message);
      expect(result).toContain('DATA:true');
    });

    test('should handle null data', () => {
      const message = {
        type: 'null_test',
        data: null
      };

      const result = textProtocol.serialize(message);
      expect(result).toContain('DATA:null');
    });

    test('should escape special characters in strings', () => {
      const message = {
        type: 'escape_test',
        data: 'Hello|World\nWith\tTabs'
      };

      const result = textProtocol.serialize(message);
      // 应该转义分隔符和特殊字符
      expect(result).toContain('DATA:Hello\\|World\\nWith\\tTabs');
    });

    test('should serialize and emit valid message successfully', () => {
      const message = { type: 'test' };
      const result = textProtocol.serializeAndEmit(message);

      expect(result).not.toBeNull();
      expect(typeof result).toBe('string');
    });
  });

  describe('deserialize', () => {
    test('should deserialize text string to message object', () => {
      const textString = 'ID:msg-456|TYPE:click_coordinates|TS:1234567890|DATA:{"x":150,"y":300}';

      const message = textProtocol.deserialize(textString);
      expect(message.id).toBe('msg-456');
      expect(message.type).toBe('click_coordinates');
      expect(message.timestamp).toBe(1234567890);
      expect(message.data.x).toBe(150);
      expect(message.data.y).toBe(300);
    });

    test('should deserialize with custom delimiter', () => {
      const customProtocol = new TextProtocol({ delimiter: ';' });
      const textString = 'ID:test123;TYPE:test;DATA:hello';

      const message = customProtocol.deserialize(textString);
      expect(message.id).toBe('test123');
      expect(message.type).toBe('test');
      expect(message.data).toBe('hello');
      customProtocol.destroy();
    });

    test('should deserialize ArrayBuffer input', () => {
      const textData = 'TYPE:test|DATA:arraybuffer';
      const encoder = new TextEncoder();
      const arrayBuffer = encoder.encode(textData);

      const message = textProtocol.deserialize(arrayBuffer);
      expect(message.type).toBe('test');
      expect(message.data).toBe('arraybuffer');
    });

    test('should unescape special characters', () => {
      const escapedText = 'TYPE:test|DATA:Hello\\|World\\nWith\\tTabs';
      const message = textProtocol.deserialize(escapedText);
      
      expect(message.type).toBe('test');
      expect(message.data).toBe('Hello|World\nWith\tTabs');
    });

    test('should parse data types correctly', () => {
      // 测试数字
      const numText = 'TYPE:test|DATA:42';
      const numMessage = textProtocol.deserialize(numText);
      expect(numMessage.data).toBe(42);

      // 测试布尔值
      const boolText = 'TYPE:test|DATA:true';
      const boolMessage = textProtocol.deserialize(boolText);
      expect(boolMessage.data).toBe(true);

      const falseText = 'TYPE:test|DATA:false';
      const falseMessage = textProtocol.deserialize(falseText);
      expect(falseMessage.data).toBe(false);

      // 测试null
      const nullText = 'TYPE:test|DATA:null';
      const nullMessage = textProtocol.deserialize(nullText);
      expect(nullMessage.data).toBe(null);

      // 测试JSON对象
      const jsonText = 'TYPE:test|DATA:{"key":"value"}';
      const jsonMessage = textProtocol.deserialize(jsonText);
      expect(jsonMessage.data.key).toBe('value');
    });

    test('should handle strict mode validation', () => {
      const strictProtocol = new TextProtocol({ strictMode: true });
      
      // 有效消息
      const validText = 'TYPE:valid|ID:123|TS:1234567890';
      expect(() => strictProtocol.deserialize(validText)).not.toThrow();

      // 无效消息 - 未知键
      const invalidText = 'TYPE:valid|UNKNOWN:value';
      expect(() => strictProtocol.deserialize(invalidText)).toThrow(/unknown/i);
      
      strictProtocol.destroy();
    });

    test('should receive and deserialize valid message', () => {
      const textString = 'TYPE:test|DATA:hello';
      const result = textProtocol.receiveAndDeserialize(textString);

      expect(result).not.toBeNull();
      expect(result!.type).toBe('test');
      expect(result!.data).toBe('hello');
    });

    test('should throw error for malformed text', () => {
      // 非严格模式下，无效部分被跳过不抛错
      const malformedText = 'TYPE:test|INVALID_FORMAT';
      const result = textProtocol.deserialize(malformedText);
      expect(result.type).toBe('test');

      // 严格模式下应抛错
      const strictProtocol = new TextProtocol({ strictMode: true });
      expect(() => strictProtocol.deserialize(malformedText)).toThrow(/invalid/i);
      strictProtocol.destroy();
    });
  });

  describe('serializeAndEmit', () => {
    test('should serialize valid message and return result', () => {
      const message = {
        type: 'test',
        data: { value: 100 }
      };

      const result = textProtocol.serializeAndEmit(message);
      expect(typeof result).toBe('string');
      expect(result).not.toBeNull();

      // 验证序列化后的内容
      expect(result).toContain('TYPE:test');
      expect(result).toContain('DATA:{"value":100}');
      expect(result).toContain('TS:'); // 包含时间戳
    });

    test('should return null for invalid message', () => {
      const invalidMessage = {} as any;
      const errorSpy = jest.fn();
      eventBus.on('protocol-error', errorSpy);

      const result = textProtocol.serializeAndEmit(invalidMessage);
      expect(result).toBeNull();
      expect(errorSpy).toHaveBeenCalled();
    });
  });

  describe('receiveAndDeserialize', () => {
    test('should deserialize valid text and return message', () => {
      const textString = 'TYPE:coordinates|DATA:{"x":250,"y":400}';

      const result = textProtocol.receiveAndDeserialize(textString);
      expect(result).not.toBeNull();
      expect(result!.type).toBe('coordinates');
      expect(result!.data.x).toBe(250);
      expect(result!.data.y).toBe(400);
    });

    test('should return null for invalid text', () => {
      // 完全无效的文本（没有 TYPE 字段）应触发异常并返回 null
      const invalidText = 'INVALID_NO_TYPE';
      const errorSpy = jest.fn();
      eventBus.on('protocol-error', errorSpy);

      const result = textProtocol.receiveAndDeserialize(invalidText);
      expect(result).toBeNull();
      expect(errorSpy).toHaveBeenCalled();
    });
  });

  describe('coordinate utilities', () => {
    test('should create simple coordinate text', () => {
      const text = textProtocol.createSimpleCoordinateText(320, 480);
      expect(typeof text).toBe('string');
      expect(text).toContain('TYPE:click');
      expect(text).toContain('DATA:{"x":320,"y":480}');
    });

    test('should extract simple coordinates from text', () => {
      const simpleText = 'x=150.5,y=250.75';
      const coordinates = textProtocol.extractSimpleCoordinates(simpleText);

      expect(coordinates).not.toBeNull();
      expect(coordinates!.x).toBe(150.5);
      expect(coordinates!.y).toBe(250.75);
    });

    test('should return null when no coordinates found', () => {
      const noCoordinatesText = 'just some text';
      const coordinates = textProtocol.extractSimpleCoordinates(noCoordinatesText);
      expect(coordinates).toBeNull();
    });
  });

  describe('configuration methods', () => {
    test('should update delimiter', () => {
      textProtocol.setDelimiter(';');
      expect(textProtocol.getTextOptions().delimiter).toBe(';');

      textProtocol.setDelimiter('#');
      expect(textProtocol.getTextOptions().delimiter).toBe('#');
    });

    test('should update include timestamp setting', () => {
      textProtocol.setIncludeTimestamp(false);
      expect(textProtocol.getTextOptions().includeTimestamp).toBe(false);

      textProtocol.setIncludeTimestamp(true);
      expect(textProtocol.getTextOptions().includeTimestamp).toBe(true);
    });

    test('should update include message ID setting', () => {
      textProtocol.setIncludeMessageId(false);
      expect(textProtocol.getTextOptions().includeMessageId).toBe(false);

      textProtocol.setIncludeMessageId(true);
      expect(textProtocol.getTextOptions().includeMessageId).toBe(true);
    });
  });
});
