# login-protocol-messages Specification

## Purpose

定义客户端-服务端登录、心跳、登出协议的 protobuf 消息结构和命令码，以及服务间内部通知消息。

## Requirements

### Requirement: LoginRequest 消息定义

`LoginRequest` SHALL 定义在 `game-shared/packages/game-protocol/proto/apps/netdemo/client-server/messages.proto` 中，包含以下字段：

| 字段 | 类型 | 编号 | 说明 |
|------|------|------|------|
| uid | int64 | 1 | 玩家唯一标识 |

#### Scenario: LoginRequest 编码
- **WHEN** 创建 `LoginRequest { uid: 10001 }` 并序列化
- **THEN** 反序列化后 `uid` SHALL 为 `10001`

### Requirement: PlayerInfo 消息定义

`PlayerInfo` SHALL 定义在 `game-shared/packages/game-protocol/proto/apps/netdemo/client-server/messages.proto` 中，作为面向客户端的轻量玩家信息结构，包含以下字段：

| 字段 | 类型 | 编号 | 说明 |
|------|------|------|------|
| uid | int64 | 1 | 玩家唯一标识 |

#### Scenario: PlayerInfo 编码
- **WHEN** 创建 `PlayerInfo { uid: 10001 }` 并序列化
- **THEN** 反序列化后 `uid` SHALL 为 `10001`

### Requirement: LoginResponse 消息定义

`LoginResponse` SHALL 定义在 `game-shared/packages/game-protocol/proto/apps/netdemo/client-server/messages.proto` 中，包含以下字段：

| 字段 | 类型 | 编号 | 说明 |
|------|------|------|------|
| ret | int32 | 1 | 返回码，0 表示成功 |
| server_time | int64 | 2 | 服务器当前时间戳（毫秒） |
| player | PlayerInfo | 3 | 玩家基础信息（登录成功时填充） |

#### Scenario: LoginResponse 成功含玩家数据
- **WHEN** 创建 `LoginResponse { ret: 0, server_time: 1700000000000, player: { uid: 10001 } }` 并序列化
- **THEN** 反序列化后 `ret` SHALL 为 `0`
- **AND** `server_time` SHALL 为 `1700000000000`
- **AND** `player.uid` SHALL 为 `10001`

#### Scenario: LoginResponse 失败时 player 为空
- **WHEN** 创建 `LoginResponse { ret: 1 }` 并序列化
- **THEN** 反序列化后 `ret` SHALL 为 `1`
- **AND** `player` SHALL 为 undefined 或默认值

### Requirement: HeartbeatRequest 消息定义

`HeartbeatRequest` SHALL 定义在 `game-shared/packages/game-protocol/proto/apps/netdemo/client-server/messages.proto` 中，无字段（空消息）。

#### Scenario: HeartbeatRequest 编码
- **WHEN** 创建 `HeartbeatRequest {}` 并序列化
- **THEN** 反序列化后 SHALL 得到有效的 `HeartbeatRequest` 实例

### Requirement: HeartbeatResponse 消息定义

`HeartbeatResponse` SHALL 定义在 `game-shared/packages/game-protocol/proto/apps/netdemo/client-server/messages.proto` 中，包含以下字段：

| 字段 | 类型 | 编号 | 说明 |
|------|------|------|------|
| server_time | int64 | 1 | 服务器当前时间戳（毫秒） |

#### Scenario: HeartbeatResponse 编码
- **WHEN** 创建 `HeartbeatResponse { server_time: 1700000000000 }` 并序列化
- **THEN** 反序列化后 `server_time` SHALL 为 `1700000000000`

### Requirement: LogoutRequest 消息定义

`LogoutRequest` SHALL 定义在 `game-shared/packages/game-protocol/proto/apps/netdemo/client-server/messages.proto` 中，无字段（空消息）。

#### Scenario: LogoutRequest 编码
- **WHEN** 创建 `LogoutRequest {}` 并序列化
- **THEN** 反序列化后 SHALL 得到有效的 `LogoutRequest` 实例

### Requirement: LogoutResponse 消息定义

`LogoutResponse` SHALL 定义在 `game-shared/packages/game-protocol/proto/apps/netdemo/client-server/messages.proto` 中，包含以下字段：

| 字段 | 类型 | 编号 | 说明 |
|------|------|------|------|
| ret | int32 | 1 | 返回码，0 表示成功 |

#### Scenario: LogoutResponse 编码
- **WHEN** 创建 `LogoutResponse { ret: 0 }` 并序列化
- **THEN** 反序列化后 `ret` SHALL 为 `0`

### Requirement: LOGIN_REQ / LOGIN_RESP 命令码

`WsMsgCmd.LOGIN_REQ` SHALL 为 `0x01100006`（SS=LOBBY, T=CLIENT_SERVER, NNNN=0x0006）。
`WsMsgCmd.LOGIN_RESP` SHALL 为 `0x01100007`（SS=LOBBY, T=CLIENT_SERVER, NNNN=0x0007）。

#### Scenario: LOGIN_REQ 命令码值
- **WHEN** 读取 `WsMsgCmd.LOGIN_REQ`
- **THEN** 值 SHALL 为 `0x01100006`

#### Scenario: LOGIN_RESP 命令码值
- **WHEN** 读取 `WsMsgCmd.LOGIN_RESP`
- **THEN** 值 SHALL 为 `0x01100007`

### Requirement: HEARTBEAT_REQ / HEARTBEAT_RESP 命令码

`WsMsgCmd.HEARTBEAT_REQ` SHALL 为 `0x01100008`。
`WsMsgCmd.HEARTBEAT_RESP` SHALL 为 `0x01100009`。

#### Scenario: HEARTBEAT_REQ 命令码值
- **WHEN** 读取 `WsMsgCmd.HEARTBEAT_REQ`
- **THEN** 值 SHALL 为 `0x01100008`

#### Scenario: HEARTBEAT_RESP 命令码值
- **WHEN** 读取 `WsMsgCmd.HEARTBEAT_RESP`
- **THEN** 值 SHALL 为 `0x01100009`

### Requirement: LOGOUT_REQ / LOGOUT_RESP 命令码

`WsMsgCmd.LOGOUT_REQ` SHALL 为 `0x0110000a`。
`WsMsgCmd.LOGOUT_RESP` SHALL 为 `0x0110000b`。

#### Scenario: LOGOUT_REQ 命令码值
- **WHEN** 读取 `WsMsgCmd.LOGOUT_REQ`
- **THEN** 值 SHALL 为 `0x0110000a`

#### Scenario: LOGOUT_RESP 命令码值
- **WHEN** 读取 `WsMsgCmd.LOGOUT_RESP`
- **THEN** 值 SHALL 为 `0x0110000b`

### Requirement: 心跳参数约定

客户端 SHALL 每 30 秒发送一次 HeartbeatRequest。服务端 SHALL 在 90 秒（3 倍心跳间隔）未收到心跳时触发该玩家的登出逻辑。

#### Scenario: 心跳正常
- **WHEN** 客户端每 30 秒发送 HeartbeatRequest
- **THEN** 服务端 SHALL 回复 HeartbeatResponse 并更新该玩家的最后心跳时间

#### Scenario: 心跳超时
- **WHEN** 服务端 90 秒未收到某玩家的 HeartbeatRequest
- **THEN** 服务端 SHALL 触发该玩家的登出流程

### Requirement: NotifyLoginSuccess 内部消息

`NotifyLoginSuccess` SHALL 定义在 `easy_server/packages/protocol/proto/service-internal/messages.proto` 中，包含以下字段：

| 字段 | 类型 | 编号 | 说明 |
|------|------|------|------|
| logic_id | int64 | 1 | 连接的逻辑 ID |
| uid | int64 | 2 | 玩家 UID |

#### Scenario: NotifyLoginSuccess 编码
- **WHEN** 创建 `NotifyLoginSuccess { logic_id: 1, uid: 10001 }` 并序列化
- **THEN** 反序列化后 `logic_id` SHALL 为 `1`
- **AND** `uid` SHALL 为 `10001`

### Requirement: NotifyLogout 内部消息

`NotifyLogout` SHALL 定义在 `easy_server/packages/protocol/proto/service-internal/messages.proto` 中，包含以下字段：

| 字段 | 类型 | 编号 | 说明 |
|------|------|------|------|
| logic_id | int64 | 1 | 连接的逻辑 ID |

#### Scenario: NotifyLogout 编码
- **WHEN** 创建 `NotifyLogout { logic_id: 1 }` 并序列化
- **THEN** 反序列化后 `logic_id` SHALL 为 `1`

### Requirement: PlayerData 扩展 uid 字段

`PlayerData` proto 消息 SHALL 新增 `uid` 字段（int64, field number 3）。

#### Scenario: PlayerData 包含 uid
- **WHEN** 创建 `PlayerData { logic_id: 1, gateway_node_id: 100, uid: 10001 }` 并序列化
- **THEN** 反序列化后 `uid` SHALL 为 `10001`
