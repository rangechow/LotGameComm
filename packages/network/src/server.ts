/**
 * 网络模块 - 服务端入口
 *
 * 导出服务端专用类型和实现。
 * 使用方式: import { NetworkServerModule } from '@rangechow/network/server'
 */

// 服务端应用层
export { NetworkServerModule } from './application/network-server-module.js';
export type { NetworkServerModuleConfig, ServerMessageHandler } from './application/network-server-module.js';

// 服务端传输层
export { WebSocketServerTransport } from './transport/websocket-server-transport.js';
export type { WebSocketServerTransportOptions } from './transport/websocket-server-transport.js';

// 共享接口
export type { IServerTransport, ServerTransportEvents } from './transport/transport-interface.js';
export type { ITransport } from './transport/transport-interface.js';

// 从独立模块 re-export（服务端也需要）
export { EventEmitter } from '@rangechow/game-events';
export type { EventCallback, IEventBus } from '@rangechow/game-events';
export type { ProtocolMessage, ProtocolType, IProtocolCodec } from '@rangechow/protocol';
