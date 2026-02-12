## MODIFIED Requirements

### Requirement: ProtocolFactory available protocol types
`ProtocolFactory` SHALL support creating protocols of type `'json'` and `'text'` only. The `'protobuf'` type SHALL be removed from the factory. Users requiring protobuf support SHALL use `GameProtocolCodec` from `@rangechow/game-protocol` directly.

#### Scenario: Create json protocol
- **WHEN** `createProtocol('json', options)` is called
- **THEN** a `JsonProtocol` instance SHALL be returned

#### Scenario: Create text protocol
- **WHEN** `createProtocol('text', options)` is called
- **THEN** a `TextProtocol` instance SHALL be returned

#### Scenario: Create protobuf protocol rejected
- **WHEN** `createProtocol('protobuf', options)` is called
- **THEN** an Error SHALL be thrown indicating protobuf is not supported via ProtocolFactory and to use GameProtocolCodec instead

## REMOVED Requirements

### Requirement: ProtobufProtocol class
**Reason**: Replaced by `GameProtocolCodec` from `@rangechow/game-protocol`. The existing `ProtobufProtocol` uses a different binary frame format incompatible with the game-protocol WS frame format, and has no production usage.
**Migration**: Use `GameProtocolCodec` from `@rangechow/game-protocol` for protobuf encoding/decoding. It implements the same `IProtocolCodec` interface.
