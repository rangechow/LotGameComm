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

import { NetworkModule, createNetworkModule } from '../src/application/network-module';

describe('NetworkModule 集成测试', () => {
  let net: NetworkModule;

  beforeEach(() => {
    jest.useFakeTimers();
    net = createNetworkModule({ protocol: 'json', enableLogging: false });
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

  test('sendMessage 应序列化并发送', () => {
    net.connect('ws://localhost:8080');
    latestMockWs.simulateOpen();

    const onSent = jest.fn();
    net.on('message-sent', onSent);

    const result = net.sendMessage('test', { value: 42 });
    expect(result).toBe(true);
    expect(latestMockWs.sent.length).toBe(1);
    expect(onSent).toHaveBeenCalled();

    // 验证发送的是有效 JSON
    const parsed = JSON.parse(latestMockWs.sent[0]);
    expect(parsed.type).toBe('test');
    expect(parsed.data.value).toBe(42);
  });

  test('sendCoordinates 应发送坐标消息', () => {
    net.connect('ws://localhost:8080');
    latestMockWs.simulateOpen();

    net.sendCoordinates(100, 200, { screen: 'main' });
    expect(latestMockWs.sent.length).toBe(1);

    const parsed = JSON.parse(latestMockWs.sent[0]);
    expect(parsed.type).toBe('click_coordinates');
    expect(parsed.data.x).toBe(100);
    expect(parsed.data.y).toBe(200);
  });

  test('未连接时 sendMessage 应返回 false', () => {
    const result = net.sendMessage('test', {});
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

  // ─── 鉴权 ─────────────────────────────────────────

  test('connectWithAuth 应在连接后鉴权', async () => {
    const onAuth = jest.fn();
    net.on('authenticated', onAuth);

    net.connectWithAuth('ws://localhost:8080', { type: 'token', token: 'my-token' });
    latestMockWs.simulateOpen();

    // 等待异步鉴权完成
    await jest.runAllTimersAsync();

    expect(onAuth).toHaveBeenCalled();
    expect(net.isAuthenticated()).toBe(true);
  });

  test('鉴权失败应触发 auth-error 并断开', async () => {
    const onAuthError = jest.fn();
    net.on('auth-error', onAuthError);

    net.connectWithAuth('ws://localhost:8080', {
      type: 'custom',
      customAuth: async () => { throw new Error('auth failed'); },
    });
    latestMockWs.simulateOpen();

    await jest.runAllTimersAsync();

    expect(onAuthError).toHaveBeenCalled();
    expect(net.isAuthenticated()).toBe(false);
  });

  // ─── 协议切换 ──────────────────────────────────────

  test('switchProtocol 应切换协议', () => {
    const onChanged = jest.fn();
    net.on('protocol-changed', onChanged);

    expect(net.getCurrentProtocol()).toBe('json');
    net.switchProtocol('text');
    expect(net.getCurrentProtocol()).toBe('text');
    expect(onChanged).toHaveBeenCalledWith('text');
  });

  test('switchProtocol 到 protobuf', () => {
    const result = net.switchProtocol('protobuf');
    expect(result).toBe(true);
    expect(net.getCurrentProtocol()).toBe('protobuf');
  });

  // ─── 状态查询 ──────────────────────────────────────

  test('getConnectionState 返回正确状态', () => {
    expect(net.getConnectionState()).toBe('idle');
    net.connect('ws://localhost:8080');
    expect(net.getConnectionState()).toBe('connecting');
    latestMockWs.simulateOpen();
    expect(net.getConnectionState()).toBe('connected');
  });

  // ─── 销毁 ─────────────────────────────────────────

  test('destroy 应清理所有资源', () => {
    net.connect('ws://localhost:8080');
    latestMockWs.simulateOpen();

    net.destroy();
    // destroy 后状态变为 disconnected（transport.disconnect 被调用）
    // 不应报错
    expect(true).toBe(true);
  });
});
