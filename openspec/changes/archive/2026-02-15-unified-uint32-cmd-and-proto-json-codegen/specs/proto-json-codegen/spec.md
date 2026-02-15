# proto-json-codegen Specification

## Purpose

自动从 .proto 文件生成 JSON 定义，供浏览器/客户端环境使用，消除手写 proto JSON 的维护负担。

## Requirements

### Requirement: gen-proto-json.ts 脚本

`gen-proto-json.ts` SHALL 使用 `protobufjs.loadSync(protoPath).toJSON()` 将 .proto 文件转换为 JSON。

- 输出路径默认 SHALL 为 `src/proto/netdemo-proto.json`
- 输出 SHALL 为格式化的 JSON（2 空格缩进）
- SHALL 支持 `--proto <path>` 和 `--output <path>` 参数
- SHALL 支持 `--dry-run` 参数（预览不写入）

#### Scenario: 生成 netdemo proto JSON
- **WHEN** `gen-proto-json.ts` 使用默认参数运行
- **THEN** SHALL 在 `src/proto/netdemo-proto.json` 生成有效 JSON
- **AND** JSON SHALL 包含 `nested.netdemomsg.nested` 下的所有消息定义
- **AND** 消息定义 SHALL 包含 fields 及其 type 和 id

#### Scenario: JSON 内容与 proto 同步
- **WHEN** proto 文件包含 TextRequest, TextResponse, ClickCoordinateRequest, ClickCoordinateResponse, MultiplyRequest, MultiplyResponse
- **THEN** 生成的 JSON SHALL 包含这 6 个消息的完整定义

### Requirement: codegen 命令集成

`package.json` 的 `codegen` 脚本 SHALL 依次执行 `pnpm scan` 和 `pnpm gen-proto-json`。
`build` 脚本 SHALL 在 TypeScript 编译前先执行 `codegen`。

#### Scenario: pnpm build 包含 codegen
- **WHEN** `pnpm build` 执行
- **THEN** SHALL 先运行 codegen（scan + gen-proto-json），再运行 tsc（ESM + CJS）

### Requirement: 前端通过 import 使用生成的 JSON

前端 SHALL 通过 `import NETDEMO_PROTO_DEFINITION from '@rangechow/game-protocol/src/proto/netdemo-proto.json'` 引入 proto 定义，不再手写内联 JSON。

#### Scenario: 初始化协议注册表
- **WHEN** `initializeProtocolRegistry({ protoDefinition: NETDEMO_PROTO_DEFINITION })` 被调用
- **THEN** SHALL 成功加载所有消息类型
