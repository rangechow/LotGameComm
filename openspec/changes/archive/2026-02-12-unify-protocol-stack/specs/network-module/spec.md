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

### Requirement: NetworkModule sendMessage works with any IProtocolCodec
`sendMessage(type, data)` SHALL construct a `ProtocolMessage` and pass it to `codec.serializeAndEmit()`. The serialized result (string or ArrayBuffer) SHALL be sent via the transport layer. This SHALL work identically whether the codec produces strings (JSON/Text) or ArrayBuffers (protobuf).

#### Scenario: Send protobuf message
- **WHEN** `sendMessage('ClickCoordinateRequest', { x: 100, y: 200 })` is called with a GameProtocolCodec
- **THEN** the codec SHALL serialize it to an ArrayBuffer (WS frame)
- **AND** the transport SHALL send the binary data

#### Scenario: Send text message
- **WHEN** `sendMessage('some-type', { key: 'value' })` is called with a TextProtocol
- **THEN** the codec SHALL serialize it to a string
- **AND** the transport SHALL send the text data

## REMOVED Requirements

### Requirement: NetworkModule hardcoded WS frame header parsing
**Reason**: Frame parsing is the responsibility of the codec layer, not the network module. The hardcoded magic/version/msgType extraction in `handleIncomingMessage` violated separation of concerns.
**Migration**: Binary messages are now decoded by the codec (e.g., `GameProtocolCodec`). Consumers should use `on('message')` instead of `on('raw-message')` for decoded protobuf messages.
