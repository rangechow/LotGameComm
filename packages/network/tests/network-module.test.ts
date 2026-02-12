/**
 * NetworkModule 集成测试
 *
 * 测试各模块协同工作
 */

// Mock WebSocket
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  onopen: ((ev: any) => void) | null = null;
  onclose: ((ev: any) => void) | null = null;
  onerror: ((ev: any) => void) | null = null;
  onmessage: ((ev: any) => void) | null = null;
  url: string;
  protocol: string;
  sent: any[] = [];

  constructor(url: string, protocols?: string | string[]) {
    this.url = url;
    this.protocol = Array.isArray(protocols) ? protocols[0] || '' : protocols || '';
    latestMockWs = this;
  }

  send(data: any) { this.sent.push(data); }
  close(code?: number, reason?: string) { this.readyState = MockWebSocket.CLOSED; }

  simulateOpen() {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.({ type: 'open' });
  }
  simulateMessage(data: string | ArrayBuffer) {
    this.onmessage?.({ data, type: 'message' });
  }
  simulateClose(code = 1000, reason = '') {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({ code, reason, type: 'close' });
  }
}

let latestMockWs: MockWebSocket;

(globalThis as any).WebSocket = class extends MockWebSocket {
  constructor(url: string, protocols?: string | string[]) {
    super(url, protocols);
  }
};
(globalThis as any).WebSocket.CONNECTING = MockWebSocket.CONNECTING;
(globalThis as any).WebSocket.OPEN = MockWebSocket.OPEN;
(globalThis as any).WebSocket.CLOSING = MockWebSocket.CLOSING;
(globalThis as any).WebSocket.CLOSED = MockWebSocket.CLOSED;

import { NetworkModule } from '../src/application/network-module';
import { EventEmitter } from '@rangechow/game-events';
import type { NetworkEvents } from '../src/types/index';

// Mock codec that uses JSON serialization
function createMockCodec() {
  return {
    serialize: (msg: any) => JSON.stringify(msg),
    deserialize: (data: any) => JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data)),
    validate: () => true,
    wrap: (msg: any) => ({ ...msg, id: msg.id || 'auto-id', timestamp: msg.timestamp || Date.now() }),
    serializeAndEmit: (msg: any) => JSON.stringify(msg),
    receiveAndDeserialize: (data: any) => {
      try {
        return JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data));
      } catch { return null; }
    },
    getFormat: () => 'json' as const,
    serializeBytes: (msgType: number, pbBytes: Uint8Array) => {
      const buf = new ArrayBuffer(pbBytes.length);
      new Uint8Array(buf).set(pbBytes);
      return buf;
    },
    destroy: () => {},
  };
}

describe('NetworkModule 集成测试', () => {
  let net: NetworkModule;
  let eventBus: EventEmitter<NetworkEvents>;

  beforeEach(() => {
    jest.useFakeTimers();
    eventBus = new EventEmitter<NetworkEvents>();
    net = new NetworkModule({
      eventBus,
      codec: createMockCodec() as any,
      enableLogging: false,
    });
  });

  afterEach(() => {
    net.destroy();
    jest.useRealTimers();
  });

  // ─── 连接管理 ──────────────────────────────────────

  test('connect 应建立连接并触发事件', () => {
    const onConnecting = jest.fn();
    const onConnected = jest.fn();
    net.on('connecting', onConnecting);
    net.on('connected', onConnected);

    net.connect('ws://localhost:8080');
    expect(onConnecting).toHaveBeenCalled();
    expect(net.getConnectionState()).toBe('connecting');

    latestMockWs.simulateOpen();
    expect(onConnected).toHaveBeenCalled();
    expect(net.getConnectionState()).toBe('connected');
    expect(net.isConnected()).toBe(true);
  });

  test('disconnect 应断开并重置状态', () => {
    const onDisconnected = jest.fn();
    net.on('disconnected', onDisconnected);

    net.connect('ws://localhost:8080');
    latestMockWs.simulateOpen();
    net.disconnect();

    expect(net.isConnected()).toBe(false);
  });

  // ─── 消息发送 ──────────────────────────────────────

  test('sendMessage 应校验 $type 并发送', () => {
    net.connect('ws://localhost:8080');
    latestMockWs.simulateOpen();

    const onSent = jest.fn();
    net.on('message-sent', onSent);

    // 模拟 protobuf.Message 实例（带 $type.name）
    const mockMessage = { $type: { name: 'TestMessage' }, value: 42 };
    const result = net.sendMessage(mockMessage);
    expect(result).toBe(true);
    expect(latestMockWs.sent.length).toBe(1);
    expect(onSent).toHaveBeenCalled();
  });

  test('sendMessage 应拒绝无 $type 的消息', () => {
    net.connect('ws://localhost:8080');
    latestMockWs.simulateOpen();

    const result = net.sendMessage({ value: 42 });
    expect(result).toBe(false);
  });

  test('未连接时 sendMessage 应返回 false', () => {
    const mockMessage = { $type: { name: 'TestMessage' } };
    const result = net.sendMessage(mockMessage);
    expect(result).toBe(false);
  });

  test('sendBytes 应发送原始帧数据', () => {
    net.connect('ws://localhost:8080');
    latestMockWs.simulateOpen();

    const pbBytes = new Uint8Array([1, 2, 3, 4]);
    const result = net.sendBytes(100, pbBytes);
    expect(result).toBe(true);
    expect(latestMockWs.sent.length).toBe(1);
  });

  test('未连接时 sendBytes 应返回 false', () => {
    const pbBytes = new Uint8Array([1, 2, 3]);
    const result = net.sendBytes(100, pbBytes);
    expect(result).toBe(false);
  });

  // ─── 消息接收 ──────────────────────────────────────

  test('接收 JSON 消息应触发 message 事件', () => {
    const onMessage = jest.fn();
    net.on('message', onMessage);

    net.connect('ws://localhost:8080');
    latestMockWs.simulateOpen();

    const msg = JSON.stringify({ type: 'pong', data: { ok: true } });
    latestMockWs.simulateMessage(msg);

    expect(onMessage).toHaveBeenCalled();
    const received = onMessage.mock.calls[0][0];
    expect(received.type).toBe('pong');
    expect(received.data.ok).toBe(true);
  });

  // ─── 状态查询 ──────────────────────────────────────

  test('getConnectionState 返回正确状态', () => {
    expect(net.getConnectionState()).toBe('idle');
    net.connect('ws://localhost:8080');
    expect(net.getConnectionState()).toBe('connecting');
    latestMockWs.simulateOpen();
    expect(net.getConnectionState()).toBe('connected');
  });

  test('getCurrentProtocol 返回 codec 格式', () => {
    expect(net.getCurrentProtocol()).toBe('json');
  });

  // ─── 销毁 ─────────────────────────────────────────

  test('destroy 应清理所有资源', () => {
    net.connect('ws://localhost:8080');
    latestMockWs.simulateOpen();

    net.destroy();
    // destroy 后不应报错
    expect(true).toBe(true);
  });
});
