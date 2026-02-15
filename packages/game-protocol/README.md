# @rangechow/game-protocol

客户端与服务端共享的网络协议库，负责 protobuf 消息定义、命令字管理和 WS 帧编解码。

## 安装

```bash
npm install @rangechow/game-protocol --registry=https://npm.pkg.github.com
```

## 核心概念

### uint32 命令字布局

所有客户端-服务端命令字使用结构化 uint32 编码 `0xSSTPNNNN`：

```
Bits:   31-24    23-20    19-16    15-0
Field:  SS       T        P        NNNN
        服务ID    协议类型   保留      序列号

SS = 目标服务 ID (8-bit, 0x00=系统, 0x01=lobby, ...)
T  = 协议类型 (4-bit, 0=系统内部, 1=客户端-服务端)
P  = 保留 (4-bit, 置 0)
NNNN = 自增序列号 (16-bit)
```

示例：

| 消息 | 值 | 说明 |
|------|------|------|
| `TEXT_REQ` | `0x01100004` | SS=1(lobby), T=1(客户端协议) |
| `CLICK_COORDINATE_REQ` | `0x01100000` | SS=1(lobby), T=1(客户端协议) |
| `SERVICE_REGISTER_REQ` | `0x00000020` | SS=0(系统), T=0(内部协议), 服务端独有 |

### 自动代码生成

命令字和 Proto JSON 均由脚本自动生成，**不要手动编辑**。

生成文件：
- `src/msg-types.ts` — `WsMsgCmd` 常量对象
- `src/msg-cmd-map.ts` — `msgCmdToMessageName` 映射表
- `src/proto/netdemo-proto.json` — protobuf JSON 定义（供前端浏览器使用）

## 开发流程

### 添加新的 protobuf 消息

1. 编辑 proto 文件 `proto/apps/netdemo/client-server/messages.proto`，添加新的 message 定义
2. 运行 `pnpm codegen` 自动重新生成 `msg-types.ts`、`msg-cmd-map.ts` 和 `netdemo-proto.json`
3. 运行 `pnpm build` 编译 TypeScript（ESM + CJS）
4. 服务端（easy_server）运行 `pnpm install` 刷新依赖链接后重新编译
5. 前端（NetDemo）无需额外配置，Proto JSON 通过 `@rangechow/game-protocol/src/proto/netdemo-proto.json` 自动导入

### 添加新的服务 ID

1. 编辑 `src/service-ids.ts`，在 `ServiceId` 中添加新常量
2. 运行 `pnpm codegen` 时通过 `--serviceId` 参数指定新服务的 ID（十六进制）

### 脚本命令

```bash
# 运行 proto 扫描器 + JSON 生成器
pnpm codegen

# 仅运行 proto 扫描器（生成 msg-types.ts + msg-cmd-map.ts）
pnpm scan

# 仅运行 proto JSON 生成器（生成 netdemo-proto.json）
pnpm gen-proto-json

# 完整构建（codegen → tsc ESM → tsc CJS）
pnpm build
```

### scan-proto.ts 参数

```bash
node --import tsx scripts/scan-proto.ts [options]

Options:
  --gameId <id>            Game ID (default: netdemo)
  --proto <path>           Proto 文件路径
  --output <path>          输出 msg-types.ts 的路径
  --serviceId <hex>        服务 ID，十六进制 (default: 01)
  --protocolType <0|1>     协议类型 (default: 1)
  --dry-run                预览输出，不写入文件
```

## 目录结构

```
game-protocol/
├── proto/
│   └── apps/netdemo/
│       └── client-server/
│           └── messages.proto        # Protobuf 消息定义（源头）
├── scripts/
│   ├── scan-proto.ts                 # 命令字扫描与生成
│   └── gen-proto-json.ts             # Proto JSON 生成
├── src/
│   ├── index.ts                      # 包入口
│   ├── msg-types.ts                  # [自动生成] WsMsgCmd 常量
│   ├── msg-cmd-map.ts                # [自动生成] msgCmd → messageName 映射
│   ├── service-ids.ts                # ServiceId / ProtocolType 常量
│   ├── cmd-utils.ts                  # uint32 命令字位操作工具
│   ├── protocol-registry.ts          # 运行时协议注册表
│   ├── ws-codec.ts                   # WS 帧编解码
│   ├── game-protocol-codec.ts        # GameProtocolCodec
│   ├── proto-helper.ts               # protobuf 辅助函数
│   ├── message-sender.ts             # 消息发送器
│   ├── message-receiver.ts           # 消息接收器
│   └── proto/
│       └── netdemo-proto.json        # [自动生成] Proto JSON
└── dist/                             # 编译输出
    ├── *.js / *.d.ts                 # ESM
    └── cjs/                          # CommonJS
```

## API

### 命令字相关

- `WsMsgCmd` — 所有客户端-服务端命令字常量
- `msgCmdToMessageName` — uint32 命令字到 protobuf 消息名的映射
- `ServiceId` — 服务 ID 枚举（SYSTEM, LOBBY）
- `ProtocolType` — 协议类型枚举（INTERNAL, CLIENT_SERVER）
- `extractServiceId(cmd)` — 从命令字提取服务 ID
- `extractProtocolType(cmd)` — 从命令字提取协议类型
- `isClientServer(cmd)` — 判断是否为客户端-服务端消息
- `buildCmdBase(serviceId, protocolType)` — 构建命令字基值
- `formatCmd(cmd)` — 格式化为 `0x01100000` 形式

### 协议注册表

- `initializeProtocolRegistry(config)` — 初始化协议注册表
- `getMessageType(name)` — 获取 protobuf Type
- `getBinding(name)` / `getBindingByMsgCmd(cmd)` — 获取消息绑定
- `getMessageName(cmd)` / `getMsgCmd(name)` — 双向查找

### WS 帧编解码

- `encodeWsFrame(frame)` / `decodeWsFrame(data)` — WS 帧编解码
- `GameProtocolCodec` — 完整的协议编解码器

## 跨项目依赖关系

```
game-shared/packages/game-protocol  (命令字 + proto 定义的单一来源)
    ↓
    ├── easy_server/packages/protocol  (通过 MsgType = {...SystemMsgType, ...WsMsgCmd} 合并)
    │   └── easy_server/services/*     (使用 MsgType.XXX_REQ/RESP 引用)
    └── NetDemo/assets/scripts         (通过 WsMsgCmd 和 proto JSON 引用)
```
