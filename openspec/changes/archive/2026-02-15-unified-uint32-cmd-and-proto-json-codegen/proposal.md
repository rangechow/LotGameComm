## Why

当前系统存在两个架构问题：

1. **命令字重复定义** — 客户端-服务端共享的命令字（如 CLICK_COORDINATE）在 `game-shared/WsMsgCmd` 和 `easy_server/MsgType` 中各定义一份，值相同但需要手动同步，违反 DRY 原则。
2. **Proto JSON 手动维护** — 前端 `NETDEMO_PROTO_DEFINITION` 是手写内联 JSON，每次 proto 变更都需手动更新，容易遗漏导致运行时错误。
3. **命令字缺乏结构** — 原有 uint16 命令字是平坦的自增序列号，无法在值本身中表达"这条消息属于哪个服务"的信息，不利于路由和调试。

## What Changes

- **BREAKING** `WsMsgCmd` 命令字从 uint16 (如 `0x0200`) 改为结构化 uint32 `0xSSTPNNNN` (如 `0x01100000`)，嵌入服务 ID 和协议类型
- **BREAKING** `easy_server/MsgType` 中移除 `TEXT_REQUEST`/`TEXT_RESPONSE`/`CLICK_COORDINATE_REQUEST` 等键名，改为从 game-shared 导入 `WsMsgCmd` 的 `TEXT_REQ`/`CLICK_COORDINATE_REQ` 等短名
- `scan-proto.ts` 重写：`--prefix` 参数替换为 `--serviceId` + `--protocolType`，自动生成 `msg-types.ts` 和 `msg-cmd-map.ts` 两个文件
- 新增 `gen-proto-json.ts` 脚本，使用 `protobufjs.loadSync().toJSON()` 生成 `netdemo-proto.json`
- `messages.proto` 新增 `TextRequest` / `TextResponse` 消息（此前缺失，服务端 decodeProto 无法工作）
- 新增 `service-ids.ts`（ServiceId/ProtocolType 常量）和 `cmd-utils.ts`（位操作工具函数）
- 服务端 `MsgType` 拆分为 `SystemMsgType`（服务端专有）+ 从 game-shared 导入的 `WsMsgCmd`（共享）
- 前端 `game.config.ts` 删除手写 proto JSON，改为 `import` 自动生成的 JSON 文件
- `package.json` 新增 `codegen` 脚本，`build` 命令自动先执行 codegen

## Capabilities

### New Capabilities
- `uint32-cmd-encoding`: 结构化 uint32 命令字体系——ServiceId/ProtocolType 常量定义、位操作工具函数、codegen 脚本支持
- `proto-json-codegen`: Proto JSON 自动生成——gen-proto-json.ts 脚本，生成浏览器可用的 JSON 定义
- `msg-cmd-map`: 命令字到消息名的映射表——自动生成的 msgCmdToMessageName，替代手写映射

### Modified Capabilities
- `game-protocol-codec`: WsMsgCmd 值从 uint16 变为 uint32，键名不变（仍为 `XXX_REQ`/`XXX_RESP`）
- `protocol-registry`: autoMsgCmdStart 默认值改为从 WsMsgCmd 最大值 +1 开始

## Impact

- **game-shared/packages/game-protocol**: 核心变更点——新增 4 个源文件 + 1 个脚本 + 3 个自动生成文件，scan-proto.ts 重写
- **easy_server/packages/protocol**: types.ts 拆分，message.ts 使用 game-shared 映射表
- **easy_server/services/lobby**: 所有 handler 键名更新（`TEXT_REQUEST` → `TEXT_REQ` 等）
- **easy_server/services/gateway**: 无变更（仅引用系统消息键名，未受影响）
- **NetDemo/assets/scripts**: game.config.ts 简化，删除 40 行手写 JSON
- **wire 兼容性**: 命令字数值变化（如 `0x0200` → `0x01100000`），需要同时更新客户端和服务端
