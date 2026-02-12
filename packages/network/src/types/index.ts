// ─── 从独立模块 re-export 类型 ──────────────────────────────
export type { EventCallback, IEventBus } from '@rangechow/game-events';
export type { ProtocolMessage, ProtocolType, IProtocolCodec, MessageProtocolOptions } from '@rangechow/protocol';

// ─── 从共享协议包 re-export（迁移中） ───────────────────────
// TODO: 在共享包发布后，取消注释并删除本地的重复定义
// export * from '@rangechow/game-protocol';

// ─── 连接状态（network 特有） ──────────────────────────────
export type ConnectionState = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'reconnecting';

// ─── 重连配置（network 特有） ──────────────────────────────
export interface ReconnectConfig {
  enabled: boolean;
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffFactor: number;
  resetAfterConnected: boolean;
}

// ─── 连接选项（network 特有） ──────────────────────────────
export interface ConnectOptions {
  reconnect?: Partial<ReconnectConfig>;
  timeout?: number;
  protocol?: 'json' | 'text' | 'protobuf';
  protocolOptions?: Record<string, any>;
}

// ─── 标准网络事件定义（network 特有） ──────────────────────
/** 标准网络事件定义 */
export interface NetworkEvents {
  // 连接事件
  'connecting': () => void;
  'connected': () => void;
  'disconnected': (code: number, reason: string) => void;
  // 重连事件
  'reconnecting': (attempt: number, maxAttempts: number) => void;
  'reconnect-failed': () => void;
  // 错误事件
  'error': (error: Error) => void;
  // 消息事件
  'message': (data: any) => void;
  'message-sent': (data: any) => void;
  'raw-message': (data: ArrayBuffer) => void;
  // 协议事件
  'protocol-changed': (protocol: string) => void;
  'protocol-error': (error: Error) => void;
}

// 保持向后兼容
export type NetworkModuleEvents = NetworkEvents;

// ─── 网络模块配置接口（network 特有） ──────────────────────
/**
 * NetworkModule 的依赖注入配置
 */
export interface NetworkModuleConfig {
  /** 共享事件总线 */
  eventBus: import('@rangechow/game-events').IEventBus<NetworkEvents>;
  /** 协议编解码器 */
  codec: import('@rangechow/protocol').IProtocolCodec;
  /** 协议工厂（可选，用于运行时切换协议） */
  protocolFactory?: any;
  /** 默认超时（毫秒） */
  timeout?: number;
  /** 是否启用日志 */
  enableLogging?: boolean;
  /** 默认重连配置 */
  reconnect?: Partial<ReconnectConfig>;
}
