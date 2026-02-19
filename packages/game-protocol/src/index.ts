export * from './messages.js';
export * from './types.js';
export * from './msg-types.js';
export * from './ws-codec.js';
export * from './message-sender.js';
export * from './message-receiver.js';
export * from './protocol-registry.js';
export { GameProtocolCodec } from './game-protocol-codec.js';
export * from './service-ids.js';
export * from './cmd-utils.js';
export { msgCmdToMessageName } from './msg-cmd-map.js';
export { msgSchemaMap } from './msg-schema-map.js';

// Re-export protobuf-es 生成的类型和 Schema（方便使用者直接从本包导入）
export {
  TextRequestSchema,
  TextResponseSchema,
  ClickCoordinateRequestSchema,
  ClickCoordinateResponseSchema,
  MultiplyRequestSchema,
  MultiplyResponseSchema,
  PlayerInfoSchema,
  LoginRequestSchema,
  LoginResponseSchema,
  HeartbeatRequestSchema,
  HeartbeatResponseSchema,
  LogoutRequestSchema,
  LogoutResponseSchema,
} from './proto/generated/apps/netdemo/client-server/messages_pb.js';

export type {
  TextRequest,
  TextResponse,
  ClickCoordinateRequest,
  ClickCoordinateResponse,
  MultiplyRequest,
  MultiplyResponse,
  PlayerInfo,
  LoginRequest,
  LoginResponse,
  HeartbeatRequest,
  HeartbeatResponse,
  LogoutRequest,
  LogoutResponse,
} from './proto/generated/apps/netdemo/client-server/messages_pb.js';

// Re-export protobuf-es 核心工具函数（方便使用者不必额外依赖 @bufbuild/protobuf）
export { create, toBinary, fromBinary } from '@bufbuild/protobuf';
