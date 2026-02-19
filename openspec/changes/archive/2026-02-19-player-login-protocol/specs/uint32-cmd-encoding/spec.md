## MODIFIED Requirements

### Requirement: SystemMsgType 常量新增登录通知

`SystemMsgType` SHALL 新增以下常量：

| 键 | 值 | 含义 |
|----|------|------|
| NOTIFY_LOGIN_SUCCESS | 0x00000030 | Lobby 通知 Gateway 玩家登录成功 |
| NOTIFY_LOGOUT | 0x00000031 | Lobby 通知 Gateway 玩家登出 |

这些常量使用 SS=SYSTEM(0x00), T=INTERNAL(0x0) 编码，序列号从 0x0030 开始。

#### Scenario: NOTIFY_LOGIN_SUCCESS 常量值
- **WHEN** 读取 `SystemMsgType.NOTIFY_LOGIN_SUCCESS`
- **THEN** 值 SHALL 为 `0x00000030`

#### Scenario: NOTIFY_LOGOUT 常量值
- **WHEN** 读取 `SystemMsgType.NOTIFY_LOGOUT`
- **THEN** 值 SHALL 为 `0x00000031`

#### Scenario: 内部消息类型判定
- **WHEN** `isClientServer(0x00000030)` is called
- **THEN** it SHALL return `false`
