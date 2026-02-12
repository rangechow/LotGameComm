import { JsonProtocol } from '../src/json-protocol';
import { ProtocolMessage } from '../src/message-protocol';
import { EventEmitter } from '@rangechow/game-events';
import { ProtocolEvents } from '../src/types';

describe('JsonProtocol', () => {
  let jsonProtocol: JsonProtocol;
  let eventBus: EventEmitter<ProtocolEvents>;

  beforeEach(() => {
    eventBus = new EventEmitter<ProtocolEvents>();
    jsonProtocol = new JsonProtocol({}, eventBus);
  });

  afterEach(() => {
    jsonProtocol.destroy();
  });

  describe('constructor', () => {
    test('should initialize with default options', () => {
      expect(jsonProtocol.getFormat()).toBe('json');
      expect(jsonProtocol.getJsonOptions().prettify).toBe(false);
      expect(jsonProtocol.getJsonOptions().circularReferenceHandling).toBe('error');
    });

    test('should merge provided options with defaults', () => {
      const customProtocol = new JsonProtocol({
        prettify: true,
        circularReferenceHandling: 'omit'
      });
      
      expect(customProtocol.getJsonOptions().prettify).toBe(true);
      expect(customProtocol.getJsonOptions().circularReferenceHandling).toBe('omit');
      customProtocol.destroy();
    });
  });

  describe('serialize', () => {
    test('should serialize simple message to JSON string', () => {
      const message: ProtocolMessage = {
        id: 'test-id',
        type: 'test_message',
        data: { foo: 'bar', count: 123 },
        timestamp: 1234567890
      };

      const result = jsonProtocol.serialize(message);
      expect(typeof result).toBe('string');
      
      // 验证JSON格式
      const parsed = JSON.parse(result);
      expect(parsed.id).toBe(message.id);
      expect(parsed.type).toBe(message.type);
      expect(parsed.data.foo).toBe(message.data.foo);
      expect(parsed.data.count).toBe(message.data.count);
      expect(parsed.timestamp).toBe(message.timestamp);
    });

    test('should prettify JSON when prettify option is enabled', () => {
      const prettyProtocol = new JsonProtocol({ prettify: true });
      const message: ProtocolMessage = {
        type: 'test',
        data: { nested: { value: 42 } }
      };

      const result = prettyProtocol.serialize(message);
      expect(result).toContain('\n'); // 美化后的JSON包含换行符
      expect(result).toContain('  '); // 美化后的JSON包含缩进
      prettyProtocol.destroy();
    });

    test('should handle circular references according to configuration', () => {
      // 创建循环引用对象
      const circularObj: any = { name: 'test' };
      circularObj.self = circularObj;

      const message: ProtocolMessage = {
        type: 'circular',
        data: circularObj
      };

      // 默认应该抛出错误
      expect(() => jsonProtocol.serialize(message)).toThrow(/circular/i);

      // 配置为omit模式
      const omitProtocol = new JsonProtocol({ circularReferenceHandling: 'omit' });
      expect(() => omitProtocol.serialize(message)).not.toThrow();
      omitProtocol.destroy();

      // 配置为ignore模式
      const ignoreProtocol = new JsonProtocol({ circularReferenceHandling: 'ignore' });
      expect(() => ignoreProtocol.serialize(message)).not.toThrow();
      ignoreProtocol.destroy();
    });

    test('should serialize and emit valid message successfully', () => {
      const message: ProtocolMessage = { type: 'test' };
      const result = jsonProtocol.serializeAndEmit(message);

      expect(result).not.toBeNull();
      expect(typeof result).toBe('string');
    });
  });

  describe('deserialize', () => {
    test('should deserialize JSON string to message object', () => {
      const jsonString = JSON.stringify({
        id: 'msg-123',
        type: 'click_coordinates',
        data: { x: 100, y: 200 },
        timestamp: 1234567890
      });

      const message = jsonProtocol.deserialize(jsonString);
      expect(message.id).toBe('msg-123');
      expect(message.type).toBe('click_coordinates');
      expect(message.data.x).toBe(100);
      expect(message.data.y).toBe(200);
      expect(message.timestamp).toBe(1234567890);
    });

    test('should deserialize ArrayBuffer input', () => {
      const jsonData = JSON.stringify({
        type: 'test',
        data: 'hello'
      });
      
      const encoder = new TextEncoder();
      const arrayBuffer = encoder.encode(jsonData);

      const message = jsonProtocol.deserialize(arrayBuffer);
      expect(message.type).toBe('test');
      expect(message.data).toBe('hello');
    });

    test('should handle strict mode validation', () => {
      const strictProtocol = new JsonProtocol({ strictMode: true });
      
      // 有效消息
      const validJson = JSON.stringify({
        type: 'valid',
        id: '123',
        timestamp: 1234567890
      });
      
      expect(() => strictProtocol.deserialize(validJson)).not.toThrow();

      // 无效消息 - 缺少类型
      const invalidJson = JSON.stringify({
        id: '123'
      });
      
      expect(() => strictProtocol.deserialize(invalidJson)).toThrow(/type/i);
      strictProtocol.destroy();
    });

    test('should receive and deserialize valid message', () => {
      const jsonString = JSON.stringify({ type: 'test', data: 'hello' });
      const result = jsonProtocol.receiveAndDeserialize(jsonString);

      expect(result).not.toBeNull();
      expect(result!.type).toBe('test');
      expect(result!.data).toBe('hello');
    });

    test('should handle invalid JSON gracefully', () => {
      const invalidJson = '{invalid json';
      expect(() => jsonProtocol.deserialize(invalidJson)).toThrow(/invalid/i);
    });
  });

  describe('serializeAndEmit', () => {
    test('should serialize valid message and return result', () => {
      const message: ProtocolMessage = {
        type: 'test',
        data: { value: 42 }
      };

      const result = jsonProtocol.serializeAndEmit(message);
      expect(typeof result).toBe('string');
      expect(result).not.toBeNull();

      // 验证序列化后的内容
      const parsed = JSON.parse(result as string);
      expect(parsed.type).toBe('test');
      expect(parsed.data.value).toBe(42);
      expect(parsed.id).toBeDefined(); // 自动生成的ID
      expect(parsed.timestamp).toBeDefined(); // 自动添加的时间戳
    });

    test('should return null for invalid message', () => {
      const invalidMessage = {} as ProtocolMessage;
      const errorSpy = jest.fn();
      eventBus.on('protocol-error', errorSpy);

      const result = jsonProtocol.serializeAndEmit(invalidMessage);
      expect(result).toBeNull();
      expect(errorSpy).toHaveBeenCalled();
    });
  });

  describe('receiveAndDeserialize', () => {
    test('should deserialize valid JSON and return message', () => {
      const jsonString = JSON.stringify({
        id: 'msg-456',
        type: 'coordinates',
        data: { x: 150, y: 300 }
      });

      const result = jsonProtocol.receiveAndDeserialize(jsonString);
      expect(result).not.toBeNull();
      expect(result!.id).toBe('msg-456');
      expect(result!.type).toBe('coordinates');
      expect(result!.data.x).toBe(150);
      expect(result!.data.y).toBe(300);
    });

    test('should return null for invalid JSON', () => {
      const invalidJson = '{broken';
      const errorSpy = jest.fn();
      eventBus.on('protocol-error', errorSpy);

      const result = jsonProtocol.receiveAndDeserialize(invalidJson);
      expect(result).toBeNull();
      expect(errorSpy).toHaveBeenCalled();
    });
  });

  describe('coordinate messages', () => {
    test('should create coordinate message', () => {
      const message = jsonProtocol.createCoordinateMessage(250, 400, {
        screenWidth: 1920,
        screenHeight: 1080
      });

      expect(message.type).toBe('click_coordinates');
      expect(message.data.x).toBe(250);
      expect(message.data.y).toBe(400);
      expect(message.data.screenWidth).toBe(1920);
      expect(message.data.screenHeight).toBe(1080);
      expect(typeof message.data.timestamp).toBe('number');
    });

    test('should extract coordinates from coordinate message', () => {
      const message = jsonProtocol.createCoordinateMessage(320, 480);
      const coordinates = jsonProtocol.extractCoordinates(message);

      expect(coordinates).not.toBeNull();
      expect(coordinates!.x).toBe(320);
      expect(coordinates!.y).toBe(480);
    });

    test('should return null when extracting coordinates from non-coordinate message', () => {
      const message: ProtocolMessage = {
        type: 'other_message',
        data: { x: 100, y: 200 }
      };

      const coordinates = jsonProtocol.extractCoordinates(message);
      expect(coordinates).toBeNull();
    });
  });

  describe('configuration methods', () => {
    test('should update prettify setting', () => {
      jsonProtocol.setPrettify(true);
      expect(jsonProtocol.getJsonOptions().prettify).toBe(true);

      jsonProtocol.setPrettify(false);
      expect(jsonProtocol.getJsonOptions().prettify).toBe(false);
    });

    test('should update circular reference handling', () => {
      jsonProtocol.setCircularReferenceHandling('omit');
      expect(jsonProtocol.getJsonOptions().circularReferenceHandling).toBe('omit');

      jsonProtocol.setCircularReferenceHandling('ignore');
      expect(jsonProtocol.getJsonOptions().circularReferenceHandling).toBe('ignore');

      jsonProtocol.setCircularReferenceHandling('error');
      expect(jsonProtocol.getJsonOptions().circularReferenceHandling).toBe('error');
    });
  });
});
