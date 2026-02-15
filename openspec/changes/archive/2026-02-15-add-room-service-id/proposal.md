## Why

新增 Room 后端服务需要在 game-shared 的 ServiceId 常量中注册 ROOM 服务 ID（SS=0x02），使得 Room 服务的内部协议 cmd 值能通过 `buildCmdBase(ServiceId.ROOM, ProtocolType.INTERNAL)` 计算。

## What Changes

- `ServiceId` 常量新增 `ROOM: 0x02`

## Capabilities

### Modified Capabilities
- `uint32-cmd-encoding`: ServiceId 常量新增 ROOM 条目

## Impact

- game-shared 包版本发布后，easy_server 和前端项目均可引用 `ServiceId.ROOM`
- 不影响现有 SYSTEM(0x00) 和 LOBBY(0x01) 的 cmd 编码
