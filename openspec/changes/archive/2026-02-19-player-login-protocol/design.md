## Context

当前系统的消息流为：客户端 WebSocket 连接到 Gateway → Gateway 为每个连接分配 logicId → 客户端消息通过 UplinkRouter 根据命令码的 ServiceId 路由到对应后端服务（如 Lobby）。

客户端-服务端消息定义在 `game-shared/packages/game-protocol/proto/apps/netdemo/client-server/messages.proto` 中，使用 `0xSSTPNNNN` 编码体系（SS=ServiceId, T=ProtocolType）。客户端-服务端消息 T=1（CLIENT_SERVER），序列号从 `0x0006` 继续分配（当前已用到 `0x0005`）。

服务间内部消息定义在 `easy_server/packages/protocol/proto/service-internal/messages.proto` 中，T=0（INTERNAL）。内部消息类型常量在 `easy_server/packages/protocol/src/types.ts` 的 `SystemMsgType` 中定义。

数据模型定义在 `easy_server/packages/protocol/proto/models/player.proto` 中，当前 `PlayerData` 仅有 `logic_id` 和 `gateway_node_id` 字段。

## Goals / Non-Goals

**Goals:**
- 定义完整的登录/登出/心跳客户端-服务端 protobuf 消息
- 定义 Gateway ↔ Lobby 的内部登录状态通知消息
- 扩展 PlayerData 模型以支持 UID 字段
- 确保命令码分配遵循现有 `0xSSTPNNNN` 编码体系

**Non-Goals:**
- 不涉及具体的 Gateway 会话状态机实现（属于 easy_server 的变更）
- 不涉及前端 UI 实现（属于 NetDemo 的变更）
- 不涉及实际的鉴权逻辑（开发期跳过）
- 不涉及断线重连（后续单独需求）

## Decisions

### Decision 1: 客户端-服务端命令码分配

Login/Heartbeat/Logout 属于 Lobby 服务（SS=0x01），协议类型为 CLIENT_SERVER（T=0x1），从序列号 0x0006 继续分配：

| 命令码 | 值 | 消息名 |
|--------|------|--------|
| LOGIN_REQ | 0x01100006 | LoginRequest |
| LOGIN_RESP | 0x01100007 | LoginResponse |
| HEARTBEAT_REQ | 0x01100008 | HeartbeatRequest |
| HEARTBEAT_RESP | 0x01100009 | HeartbeatResponse |
| LOGOUT_REQ | 0x0110000a | LogoutRequest |
| LOGOUT_RESP | 0x0110000b | LogoutResponse |

**理由**: 遵循现有 Lobby 服务的序列号递增规则，保持与 ClickCoordinate/Multiply/Text 系列的一致性。

### Decision 2: 内部通知消息命令码分配

内部消息使用 SS=0x00（SYSTEM），T=0x0（INTERNAL），在 `SystemMsgType` 中从 0x0030 开始分配（当前最高是 SERVICE_REGISTER_RESP = 0x0021）：

| 命令码 | 值 | 消息名 |
|--------|------|--------|
| NOTIFY_LOGIN_SUCCESS | 0x00000030 | NotifyLoginSuccess |
| NOTIFY_LOGOUT | 0x00000031 | NotifyLogout |

**理由**: 为内部消息留出充足的编号空间，0x0022-0x002F 留给后续可能的服务注册相关扩展。

### Decision 3: LoginResponse 消息结构

```protobuf
message PlayerInfo {
  int64 uid = 1;          // 玩家 UID
}

message LoginResponse {
  int32 ret = 1;           // 0=成功, 非0=错误码
  int64 server_time = 2;   // 服务器当前时间戳(ms)
  PlayerInfo player = 3;   // 玩家基础信息（登录成功时填充）
}
```

**理由**:
- `PlayerInfo` 是面向客户端的轻量数据结构，与服务端持久化的 `PlayerData` 分离。后续扩展昵称、等级等字段只需改 `PlayerInfo`，不影响 `PlayerData`。
- 登录成功时返回 `uid`，客户端需要知道自己的身份标识。
- `ret` 作为通用返回码，后续可扩展错误码枚举。`server_time` 用于客户端做时间校准。

### Decision 3.5: 心跳参数

心跳间隔 30 秒，客户端超过 90 秒（3 倍心跳间隔）未收到心跳，服务端触发登出。

这些参数作为约定写在 spec 中，暂不在协议消息中动态下发。

### Decision 4: PlayerData 扩展

在 `models/player.proto` 的 `PlayerData` 中新增 `uid` 字段：

```protobuf
message PlayerData {
  int64 logic_id = 1;
  int32 gateway_node_id = 2;
  int64 uid = 3;  // 玩家唯一标识（由客户端登录时传入）
}
```

**理由**: UID 作为玩家的持久身份标识，logicId 是每次连接分配的临时 ID，两者有不同语义。

### Decision 5: NotifyLoginSuccess 消息结构

```protobuf
message NotifyLoginSuccess {
  int64 logic_id = 1;
  int64 uid = 2;
}
```

Lobby 登录成功后，通过 Gateway 的内部 TCP 连接发送此消息给 Gateway，Gateway 据此更新会话状态为 LoggedIn。

## Risks / Trade-offs

- **[UID 唯一性]** → 数据库层面需要为 uid 字段添加索引或唯一约束，属于 easy_server 的变更范围
- **[命令码间隙]** → 内部消息从 0x0030 开始，留出 0x0022-0x002F 的间隙可能导致后续混淆 → 可通过注释明确标注保留区间
