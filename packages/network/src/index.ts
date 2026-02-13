/**
 * 网络模块统一入口（客户端）
 */

// 核心模块
export { NetworkModule } from './application/network-module.js';
export type { NetworkModuleOptions } from './application/network-module.js';

// 传输层
export { WebSocketTransport } from './transport/websocket-transport.js';
export type { WebSocketTransportOptions, WebSocketState, WebSocketTransportEvents } from './transport/websocket-transport.js';

// 传输层接口
export type { ITransport } from './transport/transport-interface.js';

// 从独立模块 re-export（向后兼容）
export { EventEmitter } from '@rangechow/game-events';
export type { EventCallback, IEventBus } from '@rangechow/game-events';

// 协议接口（仅导出接口类型，不导出具体实现类）
export type { ProtocolMessage, ProtocolType, IProtocolCodec } from '@rangechow/protocol';

// 网络特有类型
export type {
  ConnectionState,
  ReconnectConfig,
  NetworkEvents,
  NetworkModuleConfig,
} from './types/index.js';
