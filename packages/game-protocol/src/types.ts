// Network connection and event types

export type ConnectionState = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'reconnecting';

export interface ReconnectConfig {
  enabled: boolean;
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffFactor: number;
  resetAfterConnected: boolean;
}

export interface ConnectOptions {
  reconnect?: Partial<ReconnectConfig>;
  timeout?: number;
  protocol?: 'json' | 'text' | 'protobuf';
}

export interface NetworkEvents {
  'connecting': () => void;
  'connected': () => void;
  'disconnected': (code: number, reason: string) => void;
  'reconnecting': (attempt: number, maxAttempts: number) => void;
  'reconnect-failed': () => void;
  'error': (error: Error) => void;
  'message': (data: any) => void;
  'message-sent': (data: any) => void;
}
