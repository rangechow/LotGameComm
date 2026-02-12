/**
 * ProtobufProtocol 单元测试
 */
import { ProtobufProtocol } from '../src/protobuf-protocol';
import { ProtocolMessage } from '../src/message-protocol';

describe('ProtobufProtocol', () => {
  let protocol: ProtobufProtocol;

  beforeEach(() => {
    protocol = new ProtobufProtocol();
  });

  afterEach(() => {
    protocol.destroy();
  });

  test('getFormat 返回 protobuf', () => {
    expect(protocol.getFormat()).toBe('protobuf');
  });

  // ─── 基本序列化 / 反序列化 ────────────────────────

  test('序列化和反序列化简单消息', () => {
    const message: ProtocolMessage = {
      type: 'test',
      data: { x: 100, y: 200 },
    };

    const serialized = protocol.serialize(message);
    expect(serialized).toBeInstanceOf(ArrayBuffer);

    const deserialized = protocol.deserialize(serialized);
    expect(deserialized.type).toBe('test');
    expect(deserialized.data).toEqual({ x: 100, y: 200 });
  });

  test('序列化和反序列化带完整字段的消息', () => {
    const message: ProtocolMessage = {
      id: 'msg-001',
      type: 'click_coordinates',
      data: { x: 50, y: 75, timestamp: 1234567890 },
      timestamp: 1234567890,
      metadata: { source: 'test' },
    };

    const serialized = protocol.serialize(message);
    const deserialized = protocol.deserialize(serialized);

    expect(deserialized.type).toBe('click_coordinates');
    expect(deserialized.id).toBe('msg-001');
    expect(deserialized.data).toEqual({ x: 50, y: 75, timestamp: 1234567890 });
    expect(deserialized.timestamp).toBe(1234567890);
    expect(deserialized.metadata).toEqual({ source: 'test' });
  });

  test('序列化和反序列化空数据消息', () => {
    const message: ProtocolMessage = { type: 'ping' };
    const serialized = protocol.serialize(message);
    const deserialized = protocol.deserialize(serialized);
    expect(deserialized.type).toBe('ping');
  });

  // ─── 自定义消息类型 ────────────────────────────────

  test('注册自定义消息类型编解码器', () => {
    const encoder = (data: any) => new TextEncoder().encode(JSON.stringify(data));
    const decoder = (buffer: Uint8Array) => JSON.parse(new TextDecoder().decode(buffer));

    protocol.registerMessageType('custom', { encode: encoder, decode: decoder });
    expect(protocol.hasMessageType('custom')).toBe(true);

    const message: ProtocolMessage = {
      type: 'custom',
      data: { value: 42 },
    };

    const serialized = protocol.serialize(message);
    const deserialized = protocol.deserialize(serialized);
    expect(deserialized.type).toBe('custom');
    expect(deserialized.data).toEqual({ value: 42 });
  });

  test('unregisterMessageType 移除消息类型', () => {
    protocol.registerMessageType('temp', {
      encode: () => new Uint8Array(0),
      decode: () => null,
    });
    expect(protocol.hasMessageType('temp')).toBe(true);

    protocol.unregisterMessageType('temp');
    expect(protocol.hasMessageType('temp')).toBe(false);
  });

  test('getRegisteredTypes 返回已注册类型', () => {
    protocol.registerMessageType('a', { encode: () => new Uint8Array(0), decode: () => null });
    protocol.registerMessageType('b', { encode: () => new Uint8Array(0), decode: () => null });
    expect(protocol.getRegisteredTypes()).toEqual(['a', 'b']);
  });

  // ─── Uint8Array 输入 ──────────────────────────────

  test('deserialize 支持 Uint8Array 输入', () => {
    const message: ProtocolMessage = { type: 'test', data: 'hello' };
    const serialized = protocol.serialize(message);
    const uint8 = new Uint8Array(serialized);

    const deserialized = protocol.deserialize(uint8 as any);
    expect(deserialized.type).toBe('test');
  });

  // ─── 错误处理 ──────────────────────────────────────

  test('反序列化无效数据应抛错', () => {
    const invalidBuffer = new ArrayBuffer(2); // 太短了
    expect(() => protocol.deserialize(invalidBuffer)).toThrow();
  });

  test('反序列化版本不匹配应抛错', () => {
    const buffer = new ArrayBuffer(10);
    const view = new DataView(buffer);
    view.setUint8(0, 99); // 无效版本号
    expect(() => protocol.deserialize(buffer)).toThrow('不支持的协议版本');
  });
});
