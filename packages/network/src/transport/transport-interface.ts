/**
 * Transport layer interfaces
 *
 * Unified abstractions for client-side and server-side transports.
 */

import type { ConnectionState } from '../types/index.js';

/**
 * Client-side transport interface
 */
export interface ITransport {
  connect(): void;
  disconnect(code?: number, reason?: string): void;
  send(data: string | ArrayBuffer | ArrayBufferView): boolean;
  getState(): ConnectionState;
  destroy(): void;
  on(event: string, callback: Function, scope?: any): void;
  off(event: string, callback: Function): void;
  once(event: string, callback: Function): void;
}

/**
 * Server-side transport events
 */
export interface ServerTransportEvents {
  'listening': () => void;
  'connection': (connectionId: string) => void;
  'disconnection': (connectionId: string, code: number, reason: string) => void;
  'message': (connectionId: string, data: string | ArrayBuffer) => void;
  'error': (error: Error) => void;
}

/**
 * Server-side transport interface
 */
export interface IServerTransport {
  listen(port: number, host?: string): Promise<void>;
  close(): Promise<void>;
  send(connectionId: string, data: string | ArrayBuffer | ArrayBufferView): boolean;
  disconnect(connectionId: string, code?: number, reason?: string): void;
  getConnections(): string[];
  destroy(): void;
  on(event: string, callback: Function, scope?: any): void;
  off(event: string, callback: Function): void;
  once(event: string, callback: Function): void;
}
