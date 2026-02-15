# game-protocol-codec Specification

## Purpose

GameProtocolCodec bridges the protocol and game-protocol layers, providing protobuf-es-based serialization/deserialization over the WS frame format. It implements IProtocolCodec for use by NetworkModule.

## Requirements

### Requirement: GameProtocolCodec uses protobuf-es API

`GameProtocolCodec` SHALL use `create()`, `toBinary()`, `fromBinary()` from `@bufbuild/protobuf` instead of protobufjs `encode/decode/create/toObject`.

- `serialize()` SHALL use `create(binding.schema, data)` + `toBinary(binding.schema, msg)` for encoding
- `deserialize()` SHALL use `fromBinary(binding.schema, bytes)` for decoding
- `binding.schema` SHALL be a `DescMessage` from protobuf-es

#### Scenario: Serialize with protobuf-es
- **WHEN** `serialize()` is called with a ProtocolMessage whose `type` is `'ClickCoordinateRequest'`
- **THEN** it SHALL look up the binding by message name
- **AND** SHALL use `create(binding.schema, data)` to create the message
- **AND** SHALL use `toBinary(binding.schema, msg)` to encode
- **AND** SHALL return an ArrayBuffer containing a valid WS frame v2

#### Scenario: Deserialize with protobuf-es
- **WHEN** `deserialize()` is called with a valid WS frame v2
- **THEN** it SHALL decode the frame header to get msgCmd
- **AND** SHALL look up binding by msgCmd
- **AND** SHALL use `fromBinary(binding.schema, body)` to decode
- **AND** SHALL return a ProtocolMessage with typed `data`

### Requirement: message-sender 强类型 API

`message-sender.ts` SHALL export `sendMsg<T>(schema, data, flag?, msgId?)` 强类型发送函数。

- `sendMsg()` SHALL accept a `DescMessage` schema and strongly-typed data
- SHALL also export `sendByName(messageName, data, flag?, msgId?)` for backwards compatibility
- SHALL also export `createMsg<T>(schema, data?)` for creating messages without sending

#### Scenario: 强类型发送
- **WHEN** `sendMsg(TextRequestSchema, { text: 'hello' })` is called
- **THEN** SHALL look up binding by `schema.name`
- **AND** SHALL encode using `toBinary(schema, data)`
- **AND** SHALL return a Uint8Array containing a valid WS frame v2

### Requirement: message-receiver 强类型 API

`message-receiver.ts` SHALL export `receiveOnce<T>(schema, data)` for one-time typed message decoding.

- `receive()` SHALL use `fromBinary(binding.schema, frame.body)` to decode
- `receiveOnce<T>()` SHALL accept a schema and return `MessageShape<T> | null`

#### Scenario: 接收并解码
- **WHEN** `receive(data)` is called with binary WS frame data
- **THEN** SHALL decode the frame, look up binding, and dispatch decoded payload to handler

### Requirement: index.ts re-exports

`index.ts` SHALL re-export:
- All generated Schemas (e.g., `TextRequestSchema`, `ClickCoordinateRequestSchema`, ...)
- All generated Types (e.g., `TextRequest`, `ClickCoordinateResponse`, ...)
- `create`, `toBinary`, `fromBinary` from `@bufbuild/protobuf`
- `msgSchemaMap` from `msg-schema-map.ts`

#### Scenario: 使用者导入
- **WHEN** a consumer imports from `@rangechow/game-protocol`
- **THEN** SHALL be able to `import { TextRequestSchema, type TextRequest, create, toBinary, fromBinary }`
- **AND** SHALL be able to use `create(TextRequestSchema, { text: 'hello' })` with full type safety

### Requirement: GameProtocolCodec serializeBytes unchanged
`serializeBytes(msgCmd, pbBytes, msgId?, flag?)` API SHALL remain unchanged.

### Requirement: Error handling unchanged
`serializeAndEmit()` and `receiveAndDeserialize()` error handling pattern SHALL remain unchanged.

### Requirement: getFormat returns protobuf
`getFormat()` SHALL continue to return `'protobuf'`.
