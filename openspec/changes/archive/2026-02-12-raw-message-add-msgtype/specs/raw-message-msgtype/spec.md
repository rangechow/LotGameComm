## ADDED Requirements

### Requirement: raw-message event SHALL include msgType as first parameter
The `NetworkEvents['raw-message']` event SHALL emit `(msgType: number, data: ArrayBuffer)` where `msgType` is extracted from the WS frame header at offset 3 (2 bytes, big-endian).

#### Scenario: Normal binary message received
- **WHEN** a binary message (ArrayBuffer) with valid WS frame header is received
- **THEN** the `raw-message` event SHALL be emitted with `msgType` (extracted from header bytes 3-4) as the first argument and the full `ArrayBuffer` as the second argument

#### Scenario: Binary message with insufficient header length
- **WHEN** a binary message (ArrayBuffer) with length less than 5 bytes is received
- **THEN** the `raw-message` event SHALL be emitted with `msgType` set to `-1` and the full `ArrayBuffer` as the second argument

### Requirement: Network module SHALL NOT depend on game-protocol package
The `@rangechow/network` package SHALL extract `msgType` using inline DataView operations without importing from `@rangechow/game-protocol`.

#### Scenario: Package dependency check
- **WHEN** inspecting `@rangechow/network` package.json dependencies
- **THEN** `@rangechow/game-protocol` SHALL NOT appear in dependencies or peerDependencies

### Requirement: All raw-message consumers SHALL use updated signature
All code listening to the `raw-message` event SHALL accept `(msgType: number, data: ArrayBuffer)` as callback parameters.

#### Scenario: ClickNetworkSender handler updated
- **WHEN** `ClickNetworkSender.onRawMessage` is invoked by the `raw-message` event
- **THEN** the handler SHALL accept `msgType` as its first parameter and `data` as its second parameter
