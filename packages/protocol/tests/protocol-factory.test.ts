/**
 * ProtocolFactory 单元测试
 */
import { ProtocolFactory } from '../src/protocol-factory';
import { JsonProtocol } from '../src/json-protocol';
import { TextProtocol } from '../src/text-protocol';
import { ProtobufProtocol } from '../src/protobuf-protocol';

describe('ProtocolFactory', () => {
  let factory: ProtocolFactory;

  beforeEach(() => {
    factory = new ProtocolFactory({ defaultProtocol: 'json', enableLogging: false });
  });

  test('createProtocol 创建 JSON 协议', () => {
    const protocol = factory.createProtocol('json');
    expect(protocol).toBeInstanceOf(JsonProtocol);
    expect(protocol.getFormat()).toBe('json');
  });

  test('createProtocol 创建 Text 协议', () => {
    const protocol = factory.createProtocol('text');
    expect(protocol).toBeInstanceOf(TextProtocol);
    expect(protocol.getFormat()).toBe('text');
  });

  test('createProtocol 创建 Protobuf 协议', () => {
    const protocol = factory.createProtocol('protobuf');
    expect(protocol).toBeInstanceOf(ProtobufProtocol);
    expect(protocol.getFormat()).toBe('protobuf');
  });

  test('createProtocol 支持 ProtocolConfiguration 对象', () => {
    const protocol = factory.createProtocol({ type: 'json', options: { prettify: true } });
    expect(protocol).toBeInstanceOf(JsonProtocol);
  });

  test('createProtocol 支持两参数调用', () => {
    const protocol = factory.createProtocol('json', { prettify: true });
    expect(protocol).toBeInstanceOf(JsonProtocol);
  });

  test('不支持的协议类型应回退到备用协议', () => {
    const factoryWithFallback = new ProtocolFactory({
      defaultProtocol: 'json',
      fallbackProtocol: 'text',
      enableLogging: false,
    });
    // 强制创建一个不存在的类型
    expect(() => factoryWithFallback.createProtocol('unknown' as any)).not.toThrow();
  });

  test('createDefaultProtocol 使用默认协议', () => {
    const protocol = factory.createDefaultProtocol();
    expect(protocol.getFormat()).toBe('json');
  });

  test('autoSelectProtocol 根据内容选择协议', () => {
    expect(factory.autoSelectProtocol('hello')).toBe('text');
    expect(factory.autoSelectProtocol({ key: 'value' })).toBe('json');
    expect(factory.autoSelectProtocol(null)).toBe('json');
  });

  test('isProtocolAvailable 检查协议可用性', () => {
    expect(factory.isProtocolAvailable('json')).toBe(true);
    expect(factory.isProtocolAvailable('text')).toBe(true);
    expect(factory.isProtocolAvailable('protobuf')).toBe(true);
  });

  test('getAvailableProtocols 返回所有可用协议', () => {
    const protocols = factory.getAvailableProtocols();
    expect(protocols).toContain('json');
    expect(protocols).toContain('text');
    expect(protocols).toContain('protobuf');
  });

  test('setDefaultProtocol 和 setFallbackProtocol 应生效', () => {
    factory.setDefaultProtocol('text');
    factory.setFallbackProtocol('json');
    const options = factory.getFactoryOptions();
    expect(options.defaultProtocol).toBe('text');
    expect(options.fallbackProtocol).toBe('json');
  });

  test('createDebugProtocol 创建调试协议', () => {
    const protocol = factory.createDebugProtocol();
    expect(protocol).toBeInstanceOf(TextProtocol);
  });

  test('createHighPerformanceJsonProtocol 创建高性能 JSON 协议', () => {
    const protocol = factory.createHighPerformanceJsonProtocol();
    expect(protocol).toBeInstanceOf(JsonProtocol);
  });
});
