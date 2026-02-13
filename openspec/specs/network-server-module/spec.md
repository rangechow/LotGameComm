# network-server-module Specification

## Purpose
TBD - created by archiving change upgrade-ws-protocol-and-server-network. Update Purpose after archive.
## Requirements
### Requirement: NetworkServerModule application layer
`NetworkServerModule` SHALL be exported from `@rangechow/network/server`. It SHALL combine `IServerTransport`, `IProtocolCodec`, and `IEventBus` into a server-side application layer facade.

#### Scenario: Construct with dependencies
- **WHEN** `NetworkServerModule` is constructed with `{ transport, codec, eventBus }`
- **THEN** it SHALL be ready to call `listen()`

### Requirement: NetworkServerModule listen
`listen(port, host?)` SHALL delegate to the underlying `IServerTransport.listen()` and return a Promise that resolves when the server is ready.

#### Scenario: Start server
- **WHEN** `listen(8080)` is called
- **THEN** the server SHALL start and emit a `listening` event

### Requirement: NetworkServerModule sendTo
`sendTo(connectionId, msgCmd, data, msgId?)` SHALL serialize the message using the codec (with appropriate flag and msgCmd) and send it to the specified connection.

#### Scenario: Send response to client
- **WHEN** `sendTo('conn-1', 0x0002, responseData, requestMsgId)` is called
- **THEN** the codec SHALL serialize with `flag=MsgKind.Response`, `msgCmd=0x0002`, `msgId=requestMsgId`
- **AND** the binary frame SHALL be sent to `conn-1`

#### Scenario: Send push to client
- **WHEN** `sendTo('conn-1', 0x1000, pushData)` is called without msgId
- **THEN** the codec SHALL serialize with `flag=MsgKind.Push`, `msgCmd=0x1000`, `msgId=0`

### Requirement: NetworkServerModule broadcast
`broadcast(msgCmd, data, excludeConnectionIds?)` SHALL send a Push message to all connected clients, optionally excluding specified connections.

#### Scenario: Broadcast to all
- **WHEN** `broadcast(0x1000, gameState)` is called with 3 connected clients
- **THEN** all 3 clients SHALL receive the Push message

#### Scenario: Broadcast with exclusion
- **WHEN** `broadcast(0x1000, data, ['conn-2'])` is called
- **THEN** `conn-2` SHALL NOT receive the message
- **AND** all other connections SHALL receive it

### Requirement: NetworkServerModule onMessage
`onMessage(msgCmd, handler)` SHALL register a handler for incoming messages with the specified `msgCmd`. The handler SHALL receive `(connectionId, msgId, payload)`.

#### Scenario: Handle incoming request
- **WHEN** a Request frame with `msgCmd=0x0001` arrives from `conn-1`
- **AND** a handler is registered for `msgCmd=0x0001`
- **THEN** the handler SHALL be called with `('conn-1', msgId, decodedPayload)`

### Requirement: NetworkServerModule close and destroy
`close()` SHALL stop the server and disconnect all clients. `destroy()` SHALL call `close()` and clean up all resources including the codec.

#### Scenario: Graceful shutdown
- **WHEN** `close()` is called
- **THEN** all connections SHALL be closed
- **AND** the server SHALL stop listening

