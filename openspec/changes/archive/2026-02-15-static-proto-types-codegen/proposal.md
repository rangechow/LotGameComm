## Why

当前系统使用 `protobufjs` 库以动态方式处理 protobuf 消息：

1. **缺乏类型安全** — 运行时通过 `protobuf.Root.fromJSON()` + `lookupType()` 动态加载消息，编码/解码产物为 `any`/`Record<string, unknown>`，开发者无法获得编译期类型检查。
2. **冗余的 JSON 中间格式** — `gen-proto-json.ts` 将 `.proto` 转成 JSON，再在运行时反序列化为 `protobuf.Root`，引入不必要的中间层。
3. **运行时依赖 protobufjs** — 客户端和服务端都需要加载完整的 protobufjs 运行时（≈200KB+），对小游戏体积敏感的场景不友好。

## What Changes

- **BREAKING** 移除 `protobufjs` 运行时依赖，替换为 `@bufbuild/protobuf`（protobuf-es v2）
- **BREAKING** `MessageBinding.messageType: protobuf.Type` 替换为 `MessageBinding.schema: DescMessage`（protobuf-es）
- **BREAKING** 消息创建方式从 `binding.messageType.create(data)` 改为 `create(schema, data)`
- **BREAKING** 删除 `proto-helper.ts`、`proto-registry.ts`（动态 ProtoRegistry 类）
- 新增 `@bufbuild/buf` + `@bufbuild/protoc-gen-es` 开发依赖，自动生成强类型 TypeScript 代码
- 新增 `buf.yaml` + `buf.gen.yaml` 配置文件
- 新增 `msg-schema-map.ts`（自动生成），映射 messageName → protobuf-es Schema
- `scan-proto.ts` 重写：使用正则解析 `.proto`（移除 protobufjs devDep），额外生成 `msg-schema-map.ts`
- `protocol-registry.ts` 重写：使用 `msgSchemaMap` 静态映射而非运行时 `lookupType()`
- `message-sender.ts` 新增 `sendMsg<T>(schema, data)` 强类型 API 和 `createMsg<T>(schema, data)` 工具函数
- `message-receiver.ts` 使用 `fromBinary(schema, bytes)` 解码
- `game-protocol-codec.ts` 改用 `create/toBinary/fromBinary` 三件套
- `index.ts` 导出所有生成的 Schema 和 Types，并 re-export `create/toBinary/fromBinary`
- `package.json` 的 `codegen` 脚本改为 `pnpm gen-proto && pnpm scan`

## Capabilities

### New Capabilities
- `protobuf-es-codegen`: protobuf-es 静态代码生成——buf generate 生成强类型 Schema + TypeScript 接口
- `msg-schema-map`: messageName → protobuf-es DescMessage Schema 的自动生成映射表

### Modified Capabilities
- `protocol-registry`: 使用 protobuf-es DescMessage 替代 protobufjs Type，静态初始化
- `game-protocol-codec`: 使用 protobuf-es create/toBinary/fromBinary 替代 protobufjs encode/decode

### Removed Capabilities
- `proto-json-codegen`: 删除 gen-proto-json.ts 和 netdemo-proto.json，不再需要 JSON 中间格式

## Impact

- **game-shared/packages/game-protocol**: 核心变更点——删除 5 个旧文件，新增 3 个配置 + 1 个自动生成文件，重写 5 个核心模块
- **wire 兼容性**: 消息编码格式不变（仍为标准 protobuf 二进制 + WS frame v2），客户端和服务端需同时更新依赖
- **API 变更**: 使用者需要从 `binding.messageType.xxx()` 迁移到 `import { create, toBinary, fromBinary } from '@bufbuild/protobuf'`
