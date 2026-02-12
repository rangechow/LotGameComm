## MODIFIED Requirements

### Requirement: NetworkModule handleIncomingMessage unified codec path
`NetworkModule.handleIncomingMessage` SHALL route ALL incoming data (both `string` and `ArrayBuffer`) through `codec.receiveAndDeserialize()`. It SHALL NOT contain any frame header parsing logic. If `receiveAndDeserialize()` returns a valid `ProtocolMessage`, the `'message'` event SHALL be emitted. If it returns `null`, the `'raw-message'` event SHALL be emitted with the original data as fallback.

#### Scenario: Receive binary data with protobuf codec
- **WHEN** a binary `ArrayBuffer` message arrives and the codec is `GameProtocolCodec`
- **THEN** `codec.receiveAndDeserialize()` SHALL be called with the ArrayBuffer
- **AND** a `'message'` event SHALL be emitted with the decoded `ProtocolMessage`

#### Scenario: Receive text data with text codec
- **WHEN** a text `string` message arrives and the codec is `TextProtocol`
- **THEN** `codec.receiveAndDeserialize()` SHALL be called with the string
- **AND** a `'message'` event SHALL be emitted with the decoded `ProtocolMessage`

#### Scenario: Codec decode failure triggers raw-message fallback
- **WHEN** `codec.receiveAndDeserialize()` returns `null` for any incoming data
- **THEN** the `'raw-message'` event SHALL be emitted with the original raw data

### Requirement: NetworkModule sendMessage works with protobuf Message instances
`sendMessage(message: protobuf.Message)` SHALL accept a protobuf Message instance created by `protobuf.Type.create()`. It SHALL extract the message name via `message.$type.name`, construct a `ProtocolMessage` with `{ type: messageName, data: message }`, and pass it to `codec.serializeAndEmit()`. The serialized result SHALL be sent via the transport layer. If `message.$type` is missing or `message.$type.name` is undefined, it SHALL log a warning and return `false`.

#### Scenario: Send protobuf message instance
- **WHEN** `sendMessage(msg)` is called where `msg` is created by `protobuf.Type.create()` with `msg.$type.name === 'ClickCoordinateRequest'`
- **THEN** the codec SHALL receive a `ProtocolMessage` with `type: 'ClickCoordinateRequest'` and `data: msg`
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

## ADDED Requirements

### Requirement: NetworkModule sendBytes for raw pb body forwarding
`sendBytes(msgType: number, pbBytes: Uint8Array)` SHALL accept a numeric msgType and pre-encoded protobuf body bytes. It SHALL pass them to `codec.serializeBytes(msgType, pbBytes)` for frame header wrapping, then send the result via the transport layer. This SHALL NOT perform any protobuf encode/decode operations.

#### Scenario: Forward pre-encoded pb body
- **WHEN** `sendBytes(0x0001, pbBytes)` is called with a valid msgType and pre-encoded body
- **THEN** `codec.serializeBytes(0x0001, pbBytes)` SHALL be called
- **AND** the resulting framed binary SHALL be sent via the transport

#### Scenario: sendBytes when not connected
- **WHEN** `sendBytes(msgType, pbBytes)` is called and no transport is connected
- **THEN** a warning SHALL be logged
- **AND** the method SHALL return `false`

## REMOVED Requirements

### Requirement: NetworkModule hardcoded WS frame header parsing
**Reason**: Frame parsing is the responsibility of the codec layer, not the network module. The hardcoded magic/version/msgType extraction in `handleIncomingMessage` violated separation of concerns.
**Migration**: Binary messages are now decoded by the codec (e.g., `GameProtocolCodec`). Consumers should use `on('message')` instead of `on('raw-message')` for decoded protobuf messages.

### Requirement: NetworkModule sendCoordinates convenience method
**Reason**: Business-specific convenience method that does not belong in a generic network layer. Creating protobuf messages is now the caller's responsibility via `getMessageType` + `Type.create()`.
**Migration**: Replace `networkModule.sendCoordinates(x, y)` with:
```ts
const MsgType = getMessageType('ClickCoordinateRequest');
const msg = MsgType.create({ x, y });
networkModule.sendMessage(msg);
```
