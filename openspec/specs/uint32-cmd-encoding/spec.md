# uint32-cmd-encoding Specification

## Purpose

定义结构化 uint32 命令字编码体系，在命令字值中嵌入服务 ID 和协议类型信息，支持路由和调试。

## Requirements

### Requirement: uint32 命令字布局

所有客户端-服务端命令字 SHALL 使用 `0xSSTPNNNN` 布局：

| 位域 | 位置 | 宽度 | 含义 |
|------|------|------|------|
| SS | bits 31-24 | 8 bits | 目标服务 ID |
| T | bits 23-20 | 4 bits | 协议类型 |
| P | bits 19-16 | 4 bits | 保留（置 0） |
| NNNN | bits 15-0 | 16 bits | 自增序列号 |

#### Scenario: 从命令字提取服务 ID
- **WHEN** `extractServiceId(0x01100002)` is called
- **THEN** it SHALL return `0x01`

#### Scenario: 从命令字提取协议类型
- **WHEN** `extractProtocolType(0x01100002)` is called
- **THEN** it SHALL return `0x1`

#### Scenario: 判断客户端-服务端消息
- **WHEN** `isClientServer(0x01100002)` is called
- **THEN** it SHALL return `true`
- **WHEN** `isClientServer(0x00000020)` is called
- **THEN** it SHALL return `false`

### Requirement: ServiceId 常量

`ServiceId` SHALL 定义以下常量：

| 键 | 值 | 含义 |
|----|------|------|
| SYSTEM | 0x00 | 系统/内部消息 |
| LOBBY | 0x01 | Lobby 服务 |
| ROOM | 0x02 | Room 服务 |

### Requirement: ProtocolType 常量

`ProtocolType` SHALL 定义以下常量：

| 键 | 值 | 含义 |
|----|------|------|
| INTERNAL | 0x0 | 系统内部协议 |
| CLIENT_SERVER | 0x1 | 客户端-服务端协议 |

### Requirement: buildCmdBase 函数

`buildCmdBase(serviceId, protocolType)` SHALL 返回 `(serviceId << 24) | (protocolType << 20)`。

#### Scenario: 构建 lobby 客户端协议基值
- **WHEN** `buildCmdBase(0x01, 0x1)` is called
- **THEN** it SHALL return `0x01100000`

### Requirement: formatCmd 函数

`formatCmd(cmd)` SHALL 返回零填充 8 位十六进制字符串。

#### Scenario: 格式化命令字
- **WHEN** `formatCmd(0x01100002)` is called
- **THEN** it SHALL return `'0x01100002'`

### Requirement: scan-proto.ts 命令字生成

`scan-proto.ts` SHALL 接受 `--serviceId <hex>` 和 `--protocolType <0|1>` 参数。

- 基值 SHALL 计算为 `(serviceId << 24) | (protocolType << 20)`
- 序列号 SHALL 从 0 开始自增
- 生成的 hex 值 SHALL 格式化为 8 位（如 `0x01100000`）
- SHALL 同时生成 `msg-types.ts` 和 `msg-cmd-map.ts`

#### Scenario: 默认参数生成
- **WHEN** `scan-proto.ts` 使用默认参数（serviceId=0x01, protocolType=1）运行
- **THEN** 生成的 WsMsgCmd 值 SHALL 以 `0x01100000` 为起始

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

### Requirement: 服务端 MsgType 合并

easy_server 的 `MsgType` SHALL 由 `SystemMsgType`（服务端专有）和 `WsMsgCmd`（从 game-shared 导入）展开合并而成。

#### Scenario: MsgType 包含系统消息和客户端消息
- **WHEN** 访问 `MsgType.CLIENT_CONNECTED`
- **THEN** SHALL 返回 `0x00000001`（来自 SystemMsgType）
- **WHEN** 访问 `MsgType.CLICK_COORDINATE_REQ`
- **THEN** SHALL 返回 `0x01100000`（来自 WsMsgCmd）
