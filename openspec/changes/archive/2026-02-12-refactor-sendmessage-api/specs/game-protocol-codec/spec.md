## MODIFIED Requirements

### Requirement: GameProtocolCodec implements IProtocolCodec
`@rangechow/game-protocol` SHALL export a `GameProtocolCodec` class that implements the `IProtocolCodec` interface from `@rangechow/protocol`. The `serialize()` method SHALL accept a `ProtocolMessage` whose `data` field is a `protobuf.Message` instance. It SHALL extract the message name from `data.$type.name` (falling back to `message.type` for backward compatibility), look up the binding from the protocol-registry, encode the protobuf message, and return an `ArrayBuffer` containing a valid WS frame.

#### Scenario: Serialize a protobuf Message instance
- **WHEN** `serialize()` is called with a `ProtocolMessage` whose `data` is a `protobuf.Message` instance with `data.$type.name === 'ClickCoordinateRequest'`
- **THEN** the method SHALL use `data.$type.name` to look up the binding
- **AND** SHALL encode the message using `binding.messageType.encode(data).finish()`
- **AND** SHALL return an `ArrayBuffer` containing a valid WS frame

#### Scenario: Serialize with unregistered message type
- **WHEN** `serialize()` is called with a `ProtocolMessage` whose type is not registered in the protocol-registry
- **THEN** the method SHALL throw an Error indicating the message type is not registered

#### Scenario: Deserialize a WS frame
- **WHEN** `deserialize()` is called with an `ArrayBuffer` containing a valid WS frame
- **THEN** the method SHALL return a `ProtocolMessage` with `type` set to the protobuf message name (looked up via msgType from protocol-registry) and `data` set to the decoded plain object

#### Scenario: Deserialize invalid frame
- **WHEN** `deserialize()` is called with data that is not a valid WS frame (bad magic, truncated, etc.)
- **THEN** the method SHALL throw an Error

## ADDED Requirements

### Requirement: GameProtocolCodec serializeBytes for raw body framing
`serializeBytes(msgType: number, pbBytes: Uint8Array)` SHALL accept a numeric msgType and pre-encoded protobuf body bytes. It SHALL wrap them with the WS frame header (magic + version + msgType + bodyLen) and return the resulting `ArrayBuffer`. It SHALL NOT perform any protobuf encode/decode operations.

#### Scenario: Frame pre-encoded pb body
- **WHEN** `serializeBytes(0x0001, pbBytes)` is called with a valid msgType and body
- **THEN** the method SHALL return an `ArrayBuffer` containing a valid WS frame with the given msgType and body

#### Scenario: serializeBytes with empty body
- **WHEN** `serializeBytes(0x0001, new Uint8Array(0))` is called with an empty body
- **THEN** the method SHALL return an `ArrayBuffer` containing a valid WS frame with bodyLen of 0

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

## REMOVED Requirements

### Requirement: GameProtocolCodec createCoordinateMessage
**Reason**: Business-specific convenience method that does not belong in a generic codec interface. Message creation is now the caller's responsibility via `getMessageType` + `Type.create()`.
**Migration**: Replace `codec.createCoordinateMessage(x, y)` with:
```ts
const MsgType = getMessageType('ClickCoordinateRequest');
const msg = MsgType.create({ x, y });
```

### Requirement: IProtocolCodec createCoordinateMessage declaration
**Reason**: Removed from the interface as part of cleaning up business-specific methods from generic interfaces.
**Migration**: Same as GameProtocolCodec createCoordinateMessage above.
