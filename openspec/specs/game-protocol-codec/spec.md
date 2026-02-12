## ADDED Requirements

### Requirement: GameProtocolCodec implements IProtocolCodec
`@rangechow/game-protocol` SHALL export a `GameProtocolCodec` class that implements the `IProtocolCodec` interface from `@rangechow/protocol`. This class SHALL bridge game-protocol's protobuf encoding/decoding capabilities into the standard codec interface used by NetworkModule.

#### Scenario: Serialize a protobuf message
- **WHEN** `serialize()` is called with a `ProtocolMessage` whose `type` is a registered protobuf message name (e.g., `'ClickCoordinateRequest'`) and `data` is a plain object
- **THEN** the method SHALL return an `ArrayBuffer` containing a valid WS frame (magic + version + msgType + protobuf-encoded body)

#### Scenario: Serialize with unregistered message type
- **WHEN** `serialize()` is called with a `ProtocolMessage` whose `type` is not registered in the protocol-registry
- **THEN** the method SHALL throw an Error indicating the message type is not registered

#### Scenario: Deserialize a WS frame
- **WHEN** `deserialize()` is called with an `ArrayBuffer` containing a valid WS frame
- **THEN** the method SHALL return a `ProtocolMessage` with `type` set to the protobuf message name (looked up via msgType from protocol-registry) and `data` set to the decoded plain object

#### Scenario: Deserialize invalid frame
- **WHEN** `deserialize()` is called with data that is not a valid WS frame (bad magic, truncated, etc.)
- **THEN** the method SHALL throw an Error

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

### Requirement: game-protocol peerDependency on protocol
`@rangechow/game-protocol` package.json SHALL declare `@rangechow/protocol` as a peerDependency.

#### Scenario: Dependency declaration
- **WHEN** inspecting game-protocol's package.json
- **THEN** `@rangechow/protocol` SHALL appear in `peerDependencies`
