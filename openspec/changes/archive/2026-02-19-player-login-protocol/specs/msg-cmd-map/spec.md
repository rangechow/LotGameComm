## MODIFIED Requirements

### Requirement: msg-cmd-map.ts 自动生成

`scan-proto.ts` SHALL 在生成 `msg-types.ts` 的同时生成 `msg-cmd-map.ts`。

`msg-cmd-map.ts` SHALL 导出 `msgCmdToMessageName: Record<number, string>`，包含所有命令字到 protobuf 消息名的映射。

#### Scenario: 映射表内容（含登录/心跳/登出消息）
- **WHEN** proto 文件包含 LoginRequest (cmd=0x01100006) 和 LoginResponse (cmd=0x01100007)
- **THEN** `msgCmdToMessageName[0x01100006]` SHALL 为 `'LoginRequest'`
- **AND** `msgCmdToMessageName[0x01100007]` SHALL 为 `'LoginResponse'`
- **AND** `msgCmdToMessageName[0x01100008]` SHALL 为 `'HeartbeatRequest'`
- **AND** `msgCmdToMessageName[0x01100009]` SHALL 为 `'HeartbeatResponse'`
- **AND** `msgCmdToMessageName[0x0110000a]` SHALL 为 `'LogoutRequest'`
- **AND** `msgCmdToMessageName[0x0110000b]` SHALL 为 `'LogoutResponse'`
