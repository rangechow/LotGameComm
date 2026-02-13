# server-transport Specification

## Purpose
TBD - created by archiving change upgrade-ws-protocol-and-server-network. Update Purpose after archive.
## Requirements
### Requirement: WebSocketServerTransport listens on port
`WebSocketServerTransport` SHALL implement `IServerTransport`. `listen(port, host?)` SHALL start a WebSocket server on the given port using the Node.js `ws` library. It SHALL return a Promise that resolves when the server is ready to accept connections.

#### Scenario: Start listening
- **WHEN** `listen(8080)` is called
- **THEN** the server SHALL start accepting WebSocket connections on port 8080
- **AND** a `listening` event SHALL be emitted
- **AND** the returned Promise SHALL resolve

#### Scenario: Listen with host
- **WHEN** `listen(8080, '127.0.0.1')` is called
- **THEN** the server SHALL bind to 127.0.0.1:8080 only

### Requirement: WebSocketServerTransport manages connections
Each incoming client connection SHALL be assigned a unique `connectionId` (UUID or auto-increment string). The transport SHALL maintain an internal map of `connectionId -> WebSocket`. When a client disconnects, the entry SHALL be removed.

#### Scenario: New client connects
- **WHEN** a client establishes a WebSocket connection
- **THEN** a unique `connectionId` SHALL be assigned
- **AND** a `connection` event SHALL be emitted with the `connectionId`

#### Scenario: Client disconnects
- **WHEN** a connected client disconnects
- **THEN** a `disconnection` event SHALL be emitted with `connectionId`, close code, and reason
- **AND** the connection SHALL be removed from the internal map

#### Scenario: Query active connections
- **WHEN** `getConnections()` is called
- **THEN** it SHALL return an array of all active `connectionId` strings

### Requirement: WebSocketServerTransport sends to specific connection
`send(connectionId, data)` SHALL send data to the client identified by `connectionId`. It SHALL return `true` if the send succeeds, `false` if the connection does not exist or is not open.

#### Scenario: Send to existing connection
- **WHEN** `send('conn-1', binaryData)` is called and `conn-1` is connected
- **THEN** the data SHALL be sent to that client
- **AND** the method SHALL return `true`

#### Scenario: Send to non-existent connection
- **WHEN** `send('conn-unknown', data)` is called and `conn-unknown` does not exist
- **THEN** the method SHALL return `false`

### Requirement: WebSocketServerTransport disconnect specific client
`disconnect(connectionId, code?, reason?)` SHALL close the connection for the specified client.

#### Scenario: Disconnect client
- **WHEN** `disconnect('conn-1', 1000, 'normal')` is called
- **THEN** the WebSocket for `conn-1` SHALL be closed with code 1000 and reason 'normal'

### Requirement: WebSocketServerTransport close server
`close()` SHALL close all client connections and stop the server. It SHALL return a Promise that resolves when the server is fully stopped.

#### Scenario: Close server
- **WHEN** `close()` is called
- **THEN** all active client connections SHALL be closed
- **AND** the server SHALL stop accepting new connections
- **AND** the returned Promise SHALL resolve

### Requirement: WebSocketServerTransport destroy
`destroy()` SHALL call `close()` and release all resources.

#### Scenario: Destroy cleans up
- **WHEN** `destroy()` is called
- **THEN** the server SHALL be fully stopped and all references cleaned up

