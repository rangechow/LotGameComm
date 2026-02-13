## 1. WS Frame V2 Protocol

- [x] 1.1 Rewrite ws-codec.ts: update WS_HEADER_SIZE to 16, WS_VERSION to 2, add MsgKind enum, update WsFrame interface (flag/msgCmd/msgId replacing msgType), rewrite encodeWsFrame and decodeWsFrame
- [x] 1.2 Update msg-types.ts: rename WsMsgType to WsMsgCmd, keep existing cmd values, expand type from uint16 to uint32

## 2. Protocol Layer Updates

- [x] 2.1 Update ProtocolMessage in packages/protocol types.ts: add optional msgCmd, msgId, flag fields
- [x] 2.2 Update IProtocolCodec.serializeBytes signature to accept msgId and flag parameters
- [x] 2.3 Update protocol-registry.ts: rename msgType references to msgCmd, update MessageBinding interface
- [x] 2.4 Update GameProtocolCodec: serialize/deserialize to use v2 frame format with flag/msgCmd/msgId
- [x] 2.5 Update message-sender.ts and message-receiver.ts to work with new frame fields

## 3. Transport Interface Abstraction

- [x] 3.1 Create transport-interface.ts: define ITransport and IServerTransport interfaces, ServerTransportEvents
- [x] 3.2 Refactor WebSocketTransport to implement ITransport interface

## 4. Request/Response Correlation

- [x] 4.1 Add request() method to NetworkModule with msgId auto-increment, PendingRequest map, timeout handling
- [x] 4.2 Update handleIncomingMessage to check for Response flag and resolve pending requests
- [x] 4.3 Update sendMessage and sendBytes signatures to accept flag and msgId parameters

## 5. Server Transport and Module

- [x] 5.1 Create WebSocketServerTransport: listen, connection management, send/disconnect/close, implements IServerTransport
- [x] 5.2 Create NetworkServerModule: application layer with listen/sendTo/broadcast/onMessage/close/destroy
- [x] 5.3 Create server entry point (server.ts) exporting server-side types and classes
- [x] 5.4 Add ws dependency to network package.json

## 6. Package Exports and Integration

- [x] 6.1 Update network package index.ts: export ITransport, keep client-only default exports
- [x] 6.2 Update network package.json exports field for client/server entry point isolation
- [x] 6.3 Update game-protocol package index.ts exports for renamed types
