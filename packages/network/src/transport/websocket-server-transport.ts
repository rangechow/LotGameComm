/**
 * WebSocket Server Transport
 *
 * Server-side WebSocket transport using the Node.js `ws` library.
 * Manages multiple client connections, assigns connectionIds, and
 * provides send/disconnect/broadcast capabilities.
 */

import { EventEmitter } from '@rangechow/game-events';
import type { IServerTransport, ServerTransportEvents } from './transport-interface.js';

// Dynamic import to avoid bundling ws in browser builds
let WebSocketServer: any;

/**
 * WebSocket Server Transport Options
 */
export interface WebSocketServerTransportOptions {
  /** Maximum payload size in bytes (default: 1MB) */
  maxPayload?: number;
}

/**
 * WebSocket 服务端传输层
 */
export class WebSocketServerTransport extends EventEmitter<ServerTransportEvents> implements IServerTransport {
  private wss: any = null;
  private connections: Map<string, any> = new Map();
  private nextConnectionId: number = 1;
  private options: WebSocketServerTransportOptions;

  constructor(options: WebSocketServerTransportOptions = {}) {
    super();
    this.options = options;
  }

  /**
   * 监听端口
   */
  async listen(port: number, host?: string): Promise<void> {
    if (this.wss) {
      throw new Error('[WebSocketServerTransport] Server is already listening');
    }

    // Lazy import ws
    if (!WebSocketServer) {
      const ws = await import('ws');
      WebSocketServer = ws.WebSocketServer || ws.default?.WebSocketServer;
    }

    return new Promise<void>((resolve, reject) => {
      try {
        const serverOptions: any = {
          port,
          ...(host ? { host } : {}),
          ...(this.options.maxPayload ? { maxPayload: this.options.maxPayload } : {}),
        };

        this.wss = new WebSocketServer(serverOptions, () => {
          this.emit('listening');
          resolve();
        });

        this.wss.on('connection', (ws: any) => {
          const connectionId = `conn-${this.nextConnectionId++}`;
          this.connections.set(connectionId, ws);
          this.emit('connection', connectionId);

          ws.on('message', (data: any) => {
            // ws library may return Buffer, convert to ArrayBuffer
            if (Buffer.isBuffer(data)) {
              const ab = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
              this.emit('message', connectionId, ab);
            } else if (data instanceof ArrayBuffer) {
              this.emit('message', connectionId, data);
            } else if (typeof data === 'string') {
              this.emit('message', connectionId, data);
            }
          });

          ws.on('close', (code: number, reason: Buffer | string) => {
            this.connections.delete(connectionId);
            const reasonStr = typeof reason === 'string' ? reason : reason?.toString() || '';
            this.emit('disconnection', connectionId, code, reasonStr);
          });

          ws.on('error', (err: Error) => {
            this.emit('error', err);
          });
        });

        this.wss.on('error', (err: Error) => {
          this.emit('error', err);
          if (!this.wss?.address()) {
            reject(err);
          }
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * 发送数据到指定连接
   */
  send(connectionId: string, data: string | ArrayBuffer | ArrayBufferView): boolean {
    const ws = this.connections.get(connectionId);
    if (!ws || ws.readyState !== 1 /* WebSocket.OPEN */) {
      return false;
    }

    try {
      ws.send(data);
      return true;
    } catch (err) {
      console.error(`[WebSocketServerTransport] Send failed for ${connectionId}:`, err);
      return false;
    }
  }

  /**
   * 断开指定连接
   */
  disconnect(connectionId: string, code?: number, reason?: string): void {
    const ws = this.connections.get(connectionId);
    if (ws) {
      ws.close(code ?? 1000, reason ?? 'Server disconnect');
    }
  }

  /**
   * 获取所有活跃连接 ID
   */
  getConnections(): string[] {
    return Array.from(this.connections.keys());
  }

  /**
   * 关闭服务器
   */
  async close(): Promise<void> {
    // Close all connections
    for (const [, ws] of this.connections) {
      try {
        ws.close(1001, 'Server shutting down');
      } catch (_) {
        // ignore
      }
    }
    this.connections.clear();

    // Close server
    if (this.wss) {
      return new Promise<void>((resolve) => {
        this.wss.close(() => {
          this.wss = null;
          resolve();
        });
      });
    }
  }

  /**
   * 销毁传输层
   */
  destroy(): void {
    this.close().catch(() => {});
    this.removeAllListeners();
  }
}
