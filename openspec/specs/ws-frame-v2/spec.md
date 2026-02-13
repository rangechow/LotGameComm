# ws-frame-v2 Specification

## Purpose
TBD - created by archiving change upgrade-ws-protocol-and-server-network. Update Purpose after archive.
## Requirements
### Requirement: WS frame v2 header format
`encodeWsFrame` and `decodeWsFrame` SHALL use a 16-byte header format:

| Field   | Size   | Type   | Description                     |
|---------|--------|--------|---------------------------------|
| magic   | 2 bytes| uint16 | 0x4C17                          |
| version | 1 byte | uint8  | 2                               |
| flag    | 1 byte | uint8  | Bit field (see MsgKind)         |
| msgCmd  | 4 bytes| uint32 | Command identifier              |
| msgId   | 4 bytes| uint32 | Request/response correlation ID |
| bodyLen | 4 bytes| uint32 | Body length in bytes            |

`WS_HEADER_SIZE` SHALL be 16. `WS_VERSION` SHALL be 2.

#### Scenario: Encode and decode round-trip
- **WHEN** `encodeWsFrame({ flag: 0x00, msgCmd: 0x0001, msgId: 42, body: someBytes })` is called
- **THEN** the result SHALL be a Uint8Array of length `16 + someBytes.length`
- **AND** `decodeWsFrame(result)` SHALL return `{ flag: 0x00, msgCmd: 0x0001, msgId: 42, body: someBytes }`

#### Scenario: Decode with invalid magic
- **WHEN** `decodeWsFrame` is called with data where the first 2 bytes are not 0x4C17
- **THEN** it SHALL throw an Error indicating invalid magic number

#### Scenario: Decode with truncated header
- **WHEN** `decodeWsFrame` is called with data shorter than 16 bytes
- **THEN** it SHALL throw an Error indicating insufficient data

### Requirement: WsFrame interface
`WsFrame` SHALL be defined as:
```typescript
interface WsFrame {
  flag: number;
  msgCmd: number;
  msgId: number;
  body: Uint8Array;
}
```
The previous `msgType` field SHALL be removed.

#### Scenario: WsFrame shape
- **WHEN** a `WsFrame` object is created
- **THEN** it SHALL have `flag`, `msgCmd`, `msgId`, and `body` properties
- **AND** it SHALL NOT have a `msgType` property

### Requirement: MsgKind enum
`MsgKind` SHALL be exported as a numeric enum:
```typescript
enum MsgKind {
  Request = 0x00,
  Response = 0x01,
  Push = 0x02,
}
```

#### Scenario: Extract MsgKind from flag
- **WHEN** flag is `0x00`
- **THEN** `flag & 0x03` SHALL equal `MsgKind.Request`

#### Scenario: Response flag
- **WHEN** flag is `0x01`
- **THEN** `flag & 0x03` SHALL equal `MsgKind.Response`

#### Scenario: Push flag
- **WHEN** flag is `0x02`
- **THEN** `flag & 0x03` SHALL equal `MsgKind.Push`

### Requirement: encodeWsFrame function signature
`encodeWsFrame` SHALL accept a `WsFrame` object (containing `flag`, `msgCmd`, `msgId`, `body`) and return a `Uint8Array`.

#### Scenario: Encode request frame
- **WHEN** `encodeWsFrame({ flag: MsgKind.Request, msgCmd: 0x0001, msgId: 1, body: new Uint8Array([1,2,3]) })` is called
- **THEN** the returned Uint8Array SHALL have bytes: magic(2) + version(1) + flag(1) + msgCmd(4) + msgId(4) + bodyLen(4) + body(3) = 19 bytes

#### Scenario: Encode push frame with msgId 0
- **WHEN** `encodeWsFrame({ flag: MsgKind.Push, msgCmd: 0x1000, msgId: 0, body: new Uint8Array(0) })` is called
- **THEN** the returned Uint8Array SHALL have length 16 (header only, empty body)
- **AND** the msgId field in the binary SHALL be 0

### Requirement: decodeWsFrame function signature
`decodeWsFrame` SHALL accept `Uint8Array | ArrayBuffer` and return a `WsFrame`.

#### Scenario: Decode ArrayBuffer input
- **WHEN** `decodeWsFrame(arrayBuffer)` is called with a valid ArrayBuffer
- **THEN** it SHALL return a valid `WsFrame` object

#### Scenario: Decode Uint8Array input
- **WHEN** `decodeWsFrame(uint8Array)` is called with a valid Uint8Array
- **THEN** it SHALL return a valid `WsFrame` object

