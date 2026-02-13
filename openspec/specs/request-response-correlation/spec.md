# request-response-correlation Specification

## Purpose
TBD - created by archiving change upgrade-ws-protocol-and-server-network. Update Purpose after archive.
## Requirements
### Requirement: NetworkModule request method
`NetworkModule` SHALL expose a `request<TResp>(msgCmd: number, data: any, timeout?: number): Promise<TResp>` method. It SHALL:
1. Allocate a new auto-incrementing msgId (uint32)
2. Serialize and send the message with `flag=MsgKind.Request`, the given `msgCmd`, and the allocated `msgId`
3. Return a Promise that resolves when a Response with matching `msgId` is received
4. The resolved value SHALL be the decoded response payload

#### Scenario: Successful request-response round trip
- **WHEN** `request(0x0001, { x: 100, y: 200 })` is called
- **AND** a Response frame with matching `msgId` arrives
- **THEN** the Promise SHALL resolve with the decoded response payload

#### Scenario: Request timeout
- **WHEN** `request(0x0001, data, 5000)` is called
- **AND** no matching Response arrives within 5000ms
- **THEN** the Promise SHALL reject with a timeout Error
- **AND** the pending entry SHALL be cleaned up

#### Scenario: Request when not connected
- **WHEN** `request()` is called and the transport is not connected
- **THEN** the Promise SHALL reject with a connection Error

### Requirement: msgId auto-increment
`NetworkModule` SHALL maintain an internal uint32 counter for msgId generation. Each call to `request()` SHALL increment the counter. The counter SHALL wrap around to 1 when it exceeds `0xFFFFFFFF` (skip 0, as 0 is reserved for Push messages).

#### Scenario: Sequential msgId allocation
- **WHEN** `request()` is called three times
- **THEN** the msgIds SHALL be 1, 2, 3 respectively

#### Scenario: msgId wrap-around
- **WHEN** the internal counter reaches 0xFFFFFFFF
- **AND** `request()` is called again
- **THEN** the next msgId SHALL be 1 (skipping 0)

### Requirement: Pending request management
`NetworkModule` SHALL maintain an internal `Map<number, PendingRequest>` to track outstanding requests. When a Response message is received, the module SHALL look up the `msgId` in the pending map, resolve the corresponding Promise with the response data, and remove the entry.

#### Scenario: Response resolves pending request
- **WHEN** a Response frame with `msgId=5` is received
- **AND** there is a pending request with `msgId=5`
- **THEN** the pending Promise SHALL be resolved with the response payload
- **AND** the entry SHALL be removed from the pending map

#### Scenario: Response with unknown msgId
- **WHEN** a Response frame with `msgId=99` is received
- **AND** there is no pending request with `msgId=99`
- **THEN** the response SHALL be ignored (no error thrown)
- **AND** a warning SHALL be logged

### Requirement: Default request timeout
`NetworkModule` SHALL support a configurable default request timeout via `NetworkModuleConfig`. If no timeout is specified per-request, the default SHALL be used. If no default is configured, requests SHALL have no timeout (wait indefinitely).

#### Scenario: Per-request timeout overrides default
- **WHEN** the default timeout is 10000ms
- **AND** `request(cmd, data, 3000)` is called with explicit 3000ms timeout
- **THEN** the request SHALL timeout after 3000ms, not 10000ms

#### Scenario: No timeout configured
- **WHEN** no default timeout is set and no per-request timeout is provided
- **THEN** the request SHALL wait indefinitely for a response

