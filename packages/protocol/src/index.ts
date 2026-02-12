// 协议基类和子类
export { MessageProtocol } from './message-protocol.js';
export type { ProtocolMessage, MessageProtocolOptions } from './message-protocol.js';
export { JsonProtocol } from './json-protocol.js';
export type { JsonProtocolOptions } from './json-protocol.js';
export { TextProtocol } from './text-protocol.js';
export type { TextProtocolOptions } from './text-protocol.js';
export { ProtobufProtocol } from './protobuf-protocol.js';
export type { ProtobufProtocolOptions, ProtobufMessageType } from './protobuf-protocol.js';

// 工厂
export { ProtocolFactory } from './protocol-factory.js';
export type { ProtocolFactoryOptions, ProtocolConfiguration } from './protocol-factory.js';

// 类型
export type { ProtocolType, IProtocolCodec, ProtocolEvents, IProtocolFactory } from './types.js';
