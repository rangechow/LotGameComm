## Purpose

GameProtocolCodec bridges the protocol and game-protocol layers, providing protobuf-based serialization/deserialization over the WS frame format. It implements IProtocolCodec for use by NetworkModule.
## Requirements
### Requirement: GameProtocolCodec implements IProtocolCodec
`@rangechow/game-protocol` SHALL export a `GameProtocolCodec` class that implements the `IProtocolCodec` interface from `@rangechow/protocol`. The `serialize()` method SHALL accept a `ProtocolMessage` whose `data` field is a `protobuf.Message` instance. It SHALL extract the message name from `data.$type.name` (falling back to `message.type` for backward compatibility), look up the binding from the protocol-registry, encode the protobuf message, and return an `ArrayBuffer` containing a valid WS frame v2. The `ProtocolMessage` SHALL carry `msgCmd`, `msgId`, and `flag` fields which SHALL be written into the frame header.

#### Scenario: Serialize a protobuf Message instance with v2 frame
- **WHEN** `serialize()` is called with a `ProtocolMessage` whose `data` is a `protobuf.Message` instance with `data.$type.name === 'ClickCoordinateRequest'`, and `msgId=1`, `flag=MsgKind.Request`
- **THEN** the method SHALL use `data.$type.name` to look up the binding and obtain `msgCmd`
- **AND** SHALL encode the message using `binding.messageType.encode(data).finish()`
- **AND** SHALL return an `ArrayBuffer` containing a valid WS frame v2 with the correct `flag`, `msgCmd`, `msgId`

#### Scenario: Serialize with unregistered message type
- **WHEN** `serialize()` is called with a `ProtocolMessage` whose type is not registered in the protocol-registry
- **THEN** the method SHALL throw an Error indicating the message type is not registered

#### Scenario: Deserialize a WS frame v2
- **WHEN** `deserialize()` is called with an `ArrayBuffer` containing a valid WS frame v2
- **THEN** the method SHALL return a `ProtocolMessage` with `type` set to the protobuf message name, `data` set to the decoded plain object, and `msgCmd`, `msgId`, `flag` fields populated from the frame header

#### Scenario: Deserialize invalid frame
- **WHEN** `deserialize()` is called with data that is not a valid WS frame (bad magic, truncated, etc.)
- **THEN** the method SHALL throw an Error

### Requirement: GameProtocolCodec serializeBytes for raw body framing
`serializeBytes(msgCmd: number, pbBytes: Uint8Array, msgId?: number, flag?: number)` SHALL accept a numeric msgCmd, pre-encoded protobuf body bytes, and optional msgId and flag. It SHALL wrap them with the WS frame v2 header and return the resulting `ArrayBuffer`. It SHALL NOT perform any protobuf encode/decode operations. If `msgId` is not provided, it SHALL default to 0. If `flag` is not provided, it SHALL default to `MsgKind.Push`.

#### Scenario: Frame pre-encoded pb body with v2 header
- **WHEN** `serializeBytes(0x0001, pbBytes, 5, MsgKind.Request)` is called
- **THEN** the method SHALL return an `ArrayBuffer` containing a valid WS frame v2 with msgCmd=0x0001, msgId=5, flag=MsgKind.Request

#### Scenario: serializeBytes with defaults
- **WHEN** `serializeBytes(0x0001, pbBytes)` is called without msgId or flag
- **THEN** the method SHALL return an `ArrayBuffer` with msgId=0 and flag=MsgKind.Push

### Requirement: GameProtocolCodec serializeAndEmit wraps serialize with error handling
`serializeAndEmit()` SHALL call `serialize()` and return the result. If `serialize()` throws, it SHALL emit a `'protocol-error'` event via the event bus (if provided) and return `null`.

#### Scenario: Successful serializeAndEmit
- **WHEN** `serializeAndEmit()` is called with a valid message
- **THEN** it SHALL return the `ArrayBuffer` from `serialize()`

#### Scenario: Failed serializeAndEmit
- **WHEN** `serializeAndEmit()` is called with a message that causes `serialize()` to throw
- **THEN** it SHALL return `null` and emit `'protocol-error'` on the event bus

### Requirement: GameProtocolCodec receiveAndDeserialize wraps deserialize with error handling
`receiveAndDeserialize()` SHALL call `deserialize()` and return the result. If `deserialize()` throws, it SHALL emit a `'protocol-error'` event and return `null`.

#### Scenario: Successful receiveAndDeserialize
- **WHEN** `receiveAndDeserialize()` is called with valid WS frame data
- **THEN** it SHALL return the decoded `ProtocolMessage`

#### Scenario: Failed receiveAndDeserialize
- **WHEN** `receiveAndDeserialize()` is called with invalid data
- **THEN** it SHALL return `null` and emit `'protocol-error'`

### Requirement: GameProtocolCodec getFormat returns protobuf
`getFormat()` SHALL return `'protobuf'`.

#### Scenario: Query format
- **WHEN** `getFormat()` is called
- **THEN** it SHALL return the string `'protobuf'`

### Requirement: GameProtocolCodec validate checks registry binding
`validate()` SHALL return `true` if the message's `type` field has a corresponding binding in the protocol-registry, `false` otherwise.

#### Scenario: Valid message type
- **WHEN** `validate()` is called with a ProtocolMessage whose `type` is registered
- **THEN** it SHALL return `true`

#### Scenario: Unknown message type
- **WHEN** `validate()` is called with a ProtocolMessage whose `type` is not registered
- **THEN** it SHALL return `false`

### Requirement: GameProtocolCodec constructor accepts optional event bus
The constructor SHALL accept an optional `IEventBus<ProtocolEvents>` parameter for error event emission.

#### Scenario: Construct with event bus
- **WHEN** `GameProtocolCodec` is constructed with an event bus
- **THEN** protocol errors SHALL be emitted on that event bus

#### Scenario: Construct without event bus
- **WHEN** `GameProtocolCodec` is constructed without an event bus
- **THEN** protocol errors SHALL be logged to console without throwing

### Requirement: getMessageType exports protobuf Type from registry
`@rangechow/game-protocol` SHALL export a `getMessageType(messageName: string): protobuf.Type` function. It SHALL look up the binding by message name in the protocol-registry and return the `protobuf.Type` object. If the message name is not registered, it SHALL throw an Error.

#### Scenario: Get registered message type
- **WHEN** `getMessageType('ClickCoordinateRequest')` is called after protocol registry initialization
- **THEN** it SHALL return the `protobuf.Type` for `ClickCoordinateRequest`
- **AND** calling `.create()` on the returned Type SHALL produce a valid `protobuf.Message` with `$type.name === 'ClickCoordinateRequest'`

#### Scenario: Get unregistered message type
- **WHEN** `getMessageType('NonExistentMessage')` is called
- **THEN** it SHALL throw an Error indicating the message is not registered

### Requirement: IProtocolCodec interface includes serializeBytes
`IProtocolCodec` interface from `@rangechow/protocol` SHALL declare a `serializeBytes(msgType: number, pbBytes: Uint8Array): string | ArrayBuffer` method for frame-level wrapping of pre-encoded body bytes.

#### Scenario: Interface declaration
- **WHEN** inspecting the `IProtocolCodec` interface
- **THEN** `serializeBytes(msgType: number, pbBytes: Uint8Array): string | ArrayBuffer` SHALL be declared

### Requirement: game-protocol peerDependency on protocol
`@rangechow/game-protocol` package.json SHALL declare `@rangechow/protocol` as a peerDependency.

#### Scenario: Dependency declaration
- **WHEN** inspecting game-protocol's package.json
- **THEN** `@rangechow/protocol` SHALL appear in `peerDependencies`

### Requirement: WsMsgCmd values use uint32 encoding

`WsMsgCmd` constant values SHALL use the `0xSSTPNNNN` uint32 encoding scheme instead of the previous sequential uint16 values. For lobby client-server messages, values SHALL start at `0x01100000`.

#### Scenario: WsMsgCmd values
- **WHEN** accessing `WsMsgCmd.CLICK_COORDINATE_REQ`
- **THEN** it SHALL be a number in the `0x011000xx` range (not the old `0x0200`)

#### Scenario: WsMsgCmd key naming unchanged
- **WHEN** accessing WsMsgCmd keys
- **THEN** they SHALL follow the `XXX_REQ` / `XXX_RESP` naming convention (unchanged from previous)

