## Why

当前系统缺少玩家登录流程的协议定义。客户端连接到 Gateway 后直接开始发送业务消息，没有身份认证和登录过程。需要定义登录/登出/心跳的客户端-服务端协议消息，以及 Gateway 与 Lobby 之间的内部通知消息，支撑完整的玩家登录生命周期。

## What Changes

- 在 `messages.proto` 中新增 6 个客户端-服务端消息：`LoginRequest`、`LoginResponse`、`HeartbeatRequest`、`HeartbeatResponse`、`LogoutRequest`、`LogoutResponse`
- 在 `service-internal/messages.proto` 中新增 2 个内部消息：`NotifyLoginSuccess`、`NotifyLogout`
- 重新生成 `msg-types.ts`，新增 `LOGIN_REQ/RESP`、`HEARTBEAT_REQ/RESP`、`LOGOUT_REQ/RESP` 命令码
- 重新生成 `msg-cmd-map.ts`，新增命令码到消息名的映射
- easy_server 的 `packages/protocol` 需要新增内部消息类型常量和 re-export 生成的 protobuf schema

## Capabilities

### New Capabilities
- `login-protocol-messages`: 定义登录/登出/心跳的 protobuf 消息结构和对应的 uint32 命令码

### Modified Capabilities
- `msg-cmd-map`: 新增 Login/Heartbeat/Logout 消息到命令码映射
- `uint32-cmd-encoding`: SystemMsgType 新增 NOTIFY_LOGIN_SUCCESS / NOTIFY_LOGOUT 内部消息常量

## Impact

- **game-shared/packages/game-protocol**: proto 文件变更，msg-types.ts / msg-cmd-map.ts 重新生成，index.ts 新增导出
- **easy_server/packages/protocol**: types.ts 新增 SystemMsgType 常量，index.ts re-export 新的 protobuf schema
- **前端 (NetDemo)**: 消费新的 WsMsgCmd 命令码发送登录/心跳/登出请求
- **后端 (easy_server)**: Gateway 和 Lobby 消费新的消息类型处理登录流程
