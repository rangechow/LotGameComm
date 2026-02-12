/**
 * @rangechow/transport
 * WebSocket 传输层类型定义
 */

/**
 * 重连配置
 */
export interface ReconnectConfig {
  /** 是否启用自动重连 */
  enabled: boolean;
  /** 最大重连次数 */
  maxAttempts: number;
  /** 基础延迟时间（毫秒） */
  baseDelay: number;
  /** 最大延迟时间（毫秒） */
  maxDelay: number;
  /** 退避因子（指数退避算法参数） */
  backoffFactor: number;
  /** 连接成功后是否重置重连计数 */
  resetAfterConnected: boolean;
}

/**
 * WebSocket 连接状态
 */
export type WebSocketState = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'reconnecting';

/**
 * WebSocket 传输层配置
 */
export interface WebSocketTransportOptions {
  url: string;
  protocols?: string | string[];
  timeout?: number;
  reconnect?: Partial<ReconnectConfig>;
}

/**
 * WebSocket 传输层事件
 */
export interface WebSocketTransportEvents {
  'connected': () => void;
  'connecting': () => void;
  'disconnected': () => void;
  'reconnecting': (attempt: number) => void;
  'reconnect-failed': (error: Error) => void;
  'message': (data: string | ArrayBuffer) => void;
}
