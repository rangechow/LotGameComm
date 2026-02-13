## Purpose

NetworkModule provides the client-side application layer for network communication, managing transport connections, message serialization via codec, and event-based message handling.
## Requirements
### Requirement: NetworkModule handleIncomingMessage unified codec path
`NetworkModule.handleIncomingMessage` SHALL route ALL incoming data through `codec.receiveAndDeserialize()`. The decoded `ProtocolMessage` SHALL carry `msgCmd`, `msgId`, and `flag` fields from the frame header. If `flag` indicates a Response (`MsgKind.Response`), the module SHALL check the pending request map and resolve the matching Promise. Otherwise, the `'message'` event SHALL be emitted as before.

#### Scenario: Receive response resolves pending request
- **WHEN** a binary message arrives with `flag=MsgKind.Response` and `msgId=5`
- **AND** there is a pending request with `msgId=5`
- **THEN** the pending Promise SHALL be resolved with the decoded payload
- **AND** the `'message'` event SHALL still be emitted

#### Scenario: Receive request or push emits message event
- **WHEN** a binary message arrives with `flag=MsgKind.Request` or `flag=MsgKind.Push`
- **THEN** the `'message'` event SHALL be emitted with the decoded `ProtocolMessage`

#### Scenario: Codec decode failure triggers raw-message fallback
- **WHEN** `codec.receiveAndDeserialize()` returns `null` for any incoming data
- **THEN** the `'raw-message'` event SHALL be emitted with the original raw data

### Requirement: NetworkModule sendMessage works with protobuf Message instances
`sendMessage(message: protobuf.Message, flag?: number, msgId?: number)` SHALL accept a protobuf Message instance created by `protobuf.Type.create()`. It SHALL extract the message name via `message.$type.name`, construct a `ProtocolMessage` with `{ type: messageName, data: message, flag, msgId }`, and pass it to `codec.serializeAndEmit()`. The serialized result SHALL be sent via the transport layer. If `message.$type` is missing or `message.$type.name` is undefined, it SHALL log a warning and return `false`. If `flag` is not provided, it SHALL default to `MsgKind.Push`.

#### Scenario: Send protobuf message with flag and msgId
- **WHEN** `sendMessage(msg, MsgKind.Request, 1)` is called where `msg` is created by `protobuf.Type.create()`
- **THEN** the codec SHALL receive a `ProtocolMessage` with `type: messageName`, `data: msg`, `flag: MsgKind.Request`, `msgId: 1`
- **AND** the transport SHALL send the serialized binary data
- **AND** a `'message-sent'` event SHALL be emitted

#### Scenario: Send message without $type
- **WHEN** `sendMessage(obj)` is called where `obj` is a plain object without `$type` property
- **THEN** a warning SHALL be logged
- **AND** the method SHALL return `false` without sending

#### Scenario: Send when not connected
- **WHEN** `sendMessage(msg)` is called and no transport is connected
- **THEN** a warning SHALL be logged
- **AND** the method SHALL return `false`

### Requirement: NetworkModule sendBytes for raw pb body forwarding
`sendBytes(msgCmd: number, pbBytes: Uint8Array, msgId?: number, flag?: number)` SHALL accept a numeric msgCmd, pre-encoded protobuf body bytes, and optional msgId and flag. It SHALL pass them to `codec.serializeBytes(msgCmd, pbBytes, msgId, flag)` for frame header wrapping, then send the result via the transport layer.

#### Scenario: Forward pre-encoded pb body with v2 fields
- **WHEN** `sendBytes(0x0001, pbBytes, 5, MsgKind.Request)` is called
- **THEN** `codec.serializeBytes(0x0001, pbBytes, 5, MsgKind.Request)` SHALL be called
- **AND** the resulting framed binary SHALL be sent via the transport

#### Scenario: sendBytes when not connected
- **WHEN** `sendBytes(msgCmd, pbBytes)` is called and no transport is connected
- **THEN** a warning SHALL be logged
- **AND** the method SHALL return `false`

### Requirement: NetworkModule request method for Promise-based RPC
`NetworkModule` SHALL expose a `request<TResp>(msgCmd: number, data: any, timeout?: number): Promise<TResp>` method as specified in the `request-response-correlation` capability.

#### Scenario: request method available
- **WHEN** `networkModule.request(0x0001, data)` is called
- **THEN** it SHALL allocate a msgId, send a Request frame, and return a Promise

