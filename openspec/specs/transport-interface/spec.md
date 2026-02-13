# transport-interface Specification

## Purpose
TBD - created by archiving change upgrade-ws-protocol-and-server-network. Update Purpose after archive.
## Requirements
### Requirement: ITransport interface
`ITransport` SHALL be exported from the network package and define the contract for a client-side transport:

```typescript
interface ITransport {
  connect(): void;
  disconnect(code?: number, reason?: string): void;
  send(data: string | ArrayBuffer | ArrayBufferView): boolean;
  getState(): ConnectionState;
  destroy(): void;
  on(event: string, callback: Function, scope?: any): void;
  off(event: string, callback: Function): void;
  once(event: string, callback: Function): void;
}
```

#### Scenario: WebSocketTransport implements ITransport
- **WHEN** `WebSocketTransport` is instantiated
- **THEN** it SHALL implement all methods of `ITransport`

### Requirement: IServerTransport interface
`IServerTransport` SHALL be exported from the network server entry point and define the contract for a server-side transport:

```typescript
interface IServerTransport {
  listen(port: number, host?: string): Promise<void>;
  close(): Promise<void>;
  send(connectionId: string, data: string | ArrayBuffer | ArrayBufferView): boolean;
  disconnect(connectionId: string, code?: number, reason?: string): void;
  getConnections(): string[];
  destroy(): void;
  on(event: string, callback: Function, scope?: any): void;
  off(event: string, callback: Function): void;
  once(event: string, callback: Function): void;
}
```

#### Scenario: WebSocketServerTransport implements IServerTransport
- **WHEN** `WebSocketServerTransport` is instantiated
- **THEN** it SHALL implement all methods of `IServerTransport`

### Requirement: ServerTransportEvents interface
`ServerTransportEvents` SHALL define the events emitted by server transports:

```typescript
interface ServerTransportEvents {
  listening: () => void;
  connection: (connectionId: string) => void;
  disconnection: (connectionId: string, code: number, reason: string) => void;
  message: (connectionId: string, data: string | ArrayBuffer) => void;
  error: (error: Error) => void;
}
```

#### Scenario: Server emits connection event
- **WHEN** a new client connects to the server
- **THEN** the `connection` event SHALL be emitted with the assigned `connectionId`

#### Scenario: Server emits message event with connectionId
- **WHEN** a client sends data to the server
- **THEN** the `message` event SHALL be emitted with the `connectionId` and raw data

