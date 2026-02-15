## 1. 共享定义文件 (game-shared)

- [x] 1.1 新建 `src/service-ids.ts`：定义 ServiceId (SYSTEM=0x00, LOBBY=0x01) 和 ProtocolType (INTERNAL=0, CLIENT_SERVER=1) 常量
- [x] 1.2 新建 `src/cmd-utils.ts`：实现 extractServiceId, extractProtocolType, extractSequence, isClientServer, buildCmdBase, formatCmd 位操作工具函数
- [x] 1.3 更新 `src/index.ts`：导出 service-ids, cmd-utils, msgCmdToMessageName

## 2. Proto 消息补全

- [x] 2.1 修改 `proto/apps/netdemo/client-server/messages.proto`：新增 TextRequest { string text = 1; } 和 TextResponse { string text = 1; }

## 3. 命令字扫描器重构

- [x] 3.1 重写 `scripts/scan-proto.ts`：`--prefix` 替换为 `--serviceId` (hex) + `--protocolType` (0|1)，base = (serviceId << 24) | (protocolType << 20)，序列号从 base | 0x0000 自增
- [x] 3.2 scan-proto.ts 同时生成 `src/msg-types.ts` 和 `src/msg-cmd-map.ts`，hex 格式化为 8 位 `0x01100000`

## 4. Proto JSON 自动生成

- [x] 4.1 新建 `scripts/gen-proto-json.ts`：使用 protobuf.loadSync().toJSON() 生成 `src/proto/netdemo-proto.json`
- [x] 4.2 更新 `package.json`：新增 codegen = "pnpm scan && pnpm gen-proto-json"，build 命令前置 codegen

## 5. 协议注册表更新

- [x] 5.1 修改 `src/protocol-registry.ts`：autoMsgCmdStart 默认值改为 max(WsMsgCmd values) + 1，导入 msgCmdToMessageName

## 6. 服务端协议层重构 (easy_server)

- [x] 6.1 修改 `packages/protocol/src/types.ts`：拆分为 SystemMsgType (服务端专有) + import WsMsgCmd，合并为 MsgType
- [x] 6.2 修改 `packages/protocol/src/message.ts`：getMessageNameFromMsgType 使用 game-shared 的 msgCmdToMessageName + 本地 systemMsgTypeToName
- [x] 6.3 修改 `packages/protocol/src/index.ts`：导出 SystemMsgType

## 7. 服务端 Handler 更新 (easy_server)

- [x] 7.1 修改 `services/lobby/src/index.ts`：HANDLED_CMDS 和 handler 注册键名从 TEXT_REQUEST→TEXT_REQ, TEXT_RESPONSE→TEXT_RESP, CLICK_COORDINATE_REQUEST→CLICK_COORDINATE_REQ 等
- [x] 7.2 检查 `services/gateway/src/index.ts`：确认仅引用系统消息键名（不受影响）

## 8. 前端更新 (NetDemo)

- [x] 8.1 修改 `assets/scripts/config/game.config.ts`：删除 NETDEMO_PROTO_DEFINITION 内联对象，改为 import 自动生成的 netdemo-proto.json

## 9. 文档

- [x] 9.1 更新 `game-shared/packages/game-protocol/README.md`：添加 uint32 命令字布局说明、开发流程、脚本命令、目录结构、API 参考、跨项目依赖关系

## 10. 验证

- [x] 10.1 `pnpm codegen` 生成 msg-types.ts (6 条绑定, 0x011000xx), msg-cmd-map.ts, netdemo-proto.json
- [x] 10.2 `pnpm build` game-protocol 编译通过 (ESM + CJS)
- [x] 10.3 `pnpm build` easy_server 编译通过
- [x] 10.4 `pnpm test` easy_server 全部 141 个测试通过
