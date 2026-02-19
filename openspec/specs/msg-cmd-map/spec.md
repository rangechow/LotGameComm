# msg-cmd-map Specification

## Purpose

提供命令字（uint32）到 protobuf 消息名的自动生成映射表，消除服务端手写映射的维护负担。

## Requirements

### Requirement: msg-cmd-map.ts 自动生成

`scan-proto.ts` SHALL 在生成 `msg-types.ts` 的同时生成 `msg-cmd-map.ts`。

`msg-cmd-map.ts` SHALL 导出 `msgCmdToMessageName: Record<number, string>`，包含所有命令字到 protobuf 消息名的映射。

#### Scenario: 映射表内容
- **WHEN** proto 文件包含 ClickCoordinateRequest (cmd=0x01100000) 和 ClickCoordinateResponse (cmd=0x01100001)
- **THEN** `msgCmdToMessageName[0x01100000]` SHALL 为 `'ClickCoordinateRequest'`
- **AND** `msgCmdToMessageName[0x01100001]` SHALL 为 `'ClickCoordinateResponse'`

#### Scenario: 映射表内容（含登录/心跳/登出消息）
- **WHEN** proto 文件包含 LoginRequest (cmd=0x01100006) 和 LoginResponse (cmd=0x01100007)
- **THEN** `msgCmdToMessageName[0x01100006]` SHALL 为 `'LoginRequest'`
- **AND** `msgCmdToMessageName[0x01100007]` SHALL 为 `'LoginResponse'`
- **AND** `msgCmdToMessageName[0x01100008]` SHALL 为 `'HeartbeatRequest'`
- **AND** `msgCmdToMessageName[0x01100009]` SHALL 为 `'HeartbeatResponse'`
- **AND** `msgCmdToMessageName[0x0110000a]` SHALL 为 `'LogoutRequest'`
- **AND** `msgCmdToMessageName[0x0110000b]` SHALL 为 `'LogoutResponse'`

### Requirement: 服务端使用映射表

easy_server 的 `getMessageNameFromMsgType` SHALL 使用从 game-shared 导入的 `msgCmdToMessageName` 查找客户端-服务端消息名称。

系统消息（CLIENT_CONNECTED, CLIENT_DISCONNECTED, SERVICE_REGISTER_REQ, SERVICE_REGISTER_RESP）SHALL 使用本地 `systemMsgTypeToName` 映射。

#### Scenario: 解析客户端消息
- **WHEN** `getMessageNameFromMsgType(0x01100000)` is called
- **THEN** SHALL 返回 `'ClickCoordinateRequest'`（从 msgCmdToMessageName）

#### Scenario: 解析系统消息
- **WHEN** `getMessageNameFromMsgType(0x00000001)` is called
- **THEN** SHALL 返回 `'ClientConnected'`（从本地 systemMsgTypeToName）

#### Scenario: 未知消息
- **WHEN** `getMessageNameFromMsgType(0xFFFFFFFF)` is called
- **THEN** SHALL 返回 `null`

### Requirement: game-shared 导出

`@rangechow/game-protocol` 的 `index.ts` SHALL 导出 `msgCmdToMessageName`。
