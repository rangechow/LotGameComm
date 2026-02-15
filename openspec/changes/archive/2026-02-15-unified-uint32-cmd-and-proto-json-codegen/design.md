## Context

WS 帧和内部 TCP 帧的 msgCmd/msgType 字段已经是 uint32，帧头格式无需改动。原有 `WsMsgCmd` 使用 uint16 范围的值（如 `0x0200`），与服务端 `MsgType` 中手动同步的相同值共存。前端需要手写一份 protobuf JSON 定义用于浏览器环境，每次 proto 变更需要三处同步修改。

## Goals / Non-Goals

**Goals:**
- 建立 uint32 结构化命令字体系 `0xSSTPNNNN`，在命令字中嵌入服务 ID 和协议类型
- 消除客户端-服务端命令字的重复定义，game-shared 为单一来源
- 自动生成 Proto JSON，消除手写维护
- 自动生成 msgCmd → messageName 映射表，服务端无需手写

**Non-Goals:**
- 不改变 WS 帧头格式（已经是 uint32，无需修改）
- 不改变 protobuf 消息名称（如 `ClickCoordinateRequest` 保持不变）
- 不实现多 gameId 支持（当前仅 netdemo）
- 不改变系统内部消息（SS=0x00, T=0）的值

## Decisions

### D1: uint32 命令字布局

```
0xSSTPNNNN
  SS   = 服务 ID      (bits 31-24, 8 bits)
  T    = 协议类型     (bits 23-20, 4 bits)
  P    = 保留         (bits 19-16, 4 bits)
  NNNN = 序列号       (bits 15-0, 16 bits)
```

**Rationale**: 8-bit 服务 ID 支持最多 255 个服务，4-bit 协议类型区分系统内部 (0) 和客户端-服务端 (1)，16-bit 序列号支持每个服务 65535 个消息。系统内部消息（SS=0x00, T=0）高位全零，wire 值与当前值相同，无迁移影响。

**Alternatives considered**: 使用配置文件而非嵌入位域——增加了运行时依赖和出错可能，不如编译期确定。

### D2: 服务端 MsgType 合并策略

```typescript
export const SystemMsgType = { CLIENT_CONNECTED: 0x00000001, ... } as const;
import { WsMsgCmd } from '@rangechow/game-protocol';
export const MsgType = { ...SystemMsgType, ...WsMsgCmd } as const;
```

**Rationale**: 服务端 handler 代码继续使用 `MsgType.XXX` 统一访问，无需区分消息来源。SystemMsgType 单独导出供需要只引用系统消息的场景使用。对象展开在编译期确定，零运行时开销。

### D3: Proto JSON 生成而非手写

使用 `protobufjs.loadSync(protoPath).toJSON()` 将 .proto 文件转换为 JSON，输出到 `src/proto/netdemo-proto.json`。前端通过 `import` 引入（TypeScript `resolveJsonModule` 支持）。

**Rationale**: 消除手写 JSON 与 .proto 不同步的风险。JSON 文件纳入 TypeScript 编译流程，类型安全。生成过程集成到 `pnpm codegen`，开发流程无额外步骤。

### D4: 全量重新分配命令字值

不保留旧有命令字值，所有消息从 `base | 0x0000` 开始重新分配序列号。

**Rationale**: 这是 breaking change，但当前系统处于早期开发阶段，没有需要兼容的线上版本。全量重新分配确保序列号连续且符合新的编码规则。

### D5: 消息名映射表自动生成

`msg-cmd-map.ts` 与 `msg-types.ts` 同步生成，服务端 `message.ts` 导入 `msgCmdToMessageName` 替代手写的 `getMessageNameFromMsgType` 映射。

**Rationale**: 保证映射表与命令字定义始终一致，新增消息时无需手动更新两处。

## Risks / Trade-offs

- **[Breaking change: 命令字值变化]** → 客户端和服务端必须同时更新。由于项目处于早期阶段，风险可控
- **[键名变化: TEXT_REQUEST → TEXT_REQ]** → 服务端 handler 代码需要批量重命名。通过 IDE/grep 一次性完成
- **[单一来源依赖]** → easy_server 编译时依赖 game-protocol 的 dist 产物，需要先 build game-protocol。通过 pnpm workspace 链接管理
