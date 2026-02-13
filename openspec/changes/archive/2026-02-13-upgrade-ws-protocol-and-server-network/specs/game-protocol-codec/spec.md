## MODIFIED Requirements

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

