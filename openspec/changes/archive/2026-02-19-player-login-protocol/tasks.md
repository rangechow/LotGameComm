## 1. Proto 消息定义

- [x] 1.1 在 `game-shared/packages/game-protocol/proto/apps/netdemo/client-server/messages.proto` 中新增 PlayerInfo、LoginRequest、LoginResponse（含 PlayerInfo player 字段）、HeartbeatRequest、HeartbeatResponse、LogoutRequest、LogoutResponse 消息
- [x] 1.2 在 `easy_server/packages/protocol/proto/service-internal/messages.proto` 中新增 NotifyLoginSuccess、NotifyLogout 消息
- [x] 1.3 在 `easy_server/packages/protocol/proto/models/player.proto` 的 PlayerData 中新增 uid 字段 (int64, field number 3)

## 2. 代码生成

- [x] 2.1 运行 protobuf 代码生成，生成客户端-服务端消息的 TypeScript 类型（game-shared 和 easy_server）
- [x] 2.2 运行 scan-proto.ts 重新生成 `msg-types.ts`，新增 LOGIN_REQ/RESP、HEARTBEAT_REQ/RESP、LOGOUT_REQ/RESP 命令码
- [x] 2.3 运行 scan-proto.ts 重新生成 `msg-cmd-map.ts`，新增命令码到消息名映射

## 3. 命令码常量和导出

- [x] 3.1 在 `easy_server/packages/protocol/src/types.ts` 的 SystemMsgType 中新增 NOTIFY_LOGIN_SUCCESS (0x00000030) 和 NOTIFY_LOGOUT (0x00000031)
- [x] 3.2 在 `easy_server/packages/protocol/src/index.ts` 中 re-export 新的 protobuf schema（PlayerInfo、LoginRequest/Response、HeartbeatRequest/Response、LogoutRequest/Response、NotifyLoginSuccess、NotifyLogout、更新后的 PlayerData）
