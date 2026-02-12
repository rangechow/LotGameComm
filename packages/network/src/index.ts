/**
 * 网络模块统一入口
 */

// 核心模块
export { NetworkModule, createNetworkModule } from './application/network-module.js';
export type { NetworkModuleOptions } from './application/network-module.js';

// 传输层
export { WebSocketTransport } from './transport/websocket-transport.js';
export type { WebSocketTransportOptions, WebSocketState, WebSocketTransportEvents } from './transport/websocket-transport.js';

// 从独立模块 re-export（向后兼容）
export { EventEmitter } from '@rangechow/game-events';
export type { EventCallback, IEventBus } from '@rangechow/game-events';

export { MessageProtocol, JsonProtocol, TextProtocol, ProtobufProtocol, ProtocolFactory } from '@rangechow/protocol';
export type { ProtocolMessage, MessageProtocolOptions, JsonProtocolOptions, TextProtocolOptions, ProtobufProtocolOptions, ProtobufMessageType, ProtocolFactoryOptions, ProtocolType, IProtocolCodec, ProtocolEvents } from '@rangechow/protocol';

// 网络特有类型
export type {
  ConnectionState,
  ReconnectConfig,
  ConnectOptions,
  NetworkEvents,
  NetworkModuleEvents,
  NetworkModuleConfig,
} from './types/index.js';
