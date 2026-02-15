# protobuf-es-codegen Specification

## Purpose

使用 protobuf-es (@bufbuild/protobuf) 从 .proto 文件自动生成强类型 TypeScript 代码，取代 protobufjs 的动态 JSON 加载方式。

## Requirements

### Requirement: buf generate 生成 TypeScript 代码

`buf generate` SHALL 使用 `@bufbuild/protoc-gen-es` 插件，从 `proto/` 目录下的 `.proto` 文件生成 TypeScript 文件到 `src/proto/generated/` 目录。

- 生成目标 SHALL 为 `target=ts`（纯 TypeScript 源文件）
- 每个 `.proto` 文件 SHALL 生成对应的 `_pb.ts` 文件
- 生成的文件 SHALL 包含：每个 message 的 `GenMessage<T>` 类型 Schema 和对应的 TypeScript interface

#### Scenario: 生成 netdemo messages
- **WHEN** `buf generate` 执行
- **THEN** SHALL 在 `src/proto/generated/apps/netdemo/client-server/messages_pb.ts` 生成代码
- **AND** SHALL 导出 `TextRequestSchema`, `TextResponseSchema`, `ClickCoordinateRequestSchema` 等 Schema
- **AND** SHALL 导出 `TextRequest`, `TextResponse`, `ClickCoordinateRequest` 等 TypeScript 类型

### Requirement: buf.yaml 和 buf.gen.yaml 配置

- `buf.yaml` SHALL 声明 `proto/` 为模块路径
- `buf.gen.yaml` SHALL 配置 `protoc-gen-es` 插件，输出到 `src/proto/generated`，target 为 `ts`

### Requirement: scan-proto.ts 生成 msg-schema-map.ts

`scan-proto.ts` SHALL 使用正则表达式解析 `.proto` 文件提取 message 名称（不依赖 protobufjs），并额外生成 `src/msg-schema-map.ts`。

- `msg-schema-map.ts` SHALL 导入所有生成的 Schema
- `msg-schema-map.ts` SHALL 导出 `msgSchemaMap: Record<string, DescMessage>` 映射 messageName → Schema
- `msg-schema-map.ts` SHALL re-export 所有 message 类型

#### Scenario: msg-schema-map.ts 内容
- **WHEN** `scan-proto.ts` 执行
- **THEN** `msg-schema-map.ts` SHALL 包含 `import { TextRequestSchema, ... } from './proto/generated/...'`
- **AND** SHALL 包含 `'TextRequest': TextRequestSchema` 等映射条目

### Requirement: codegen 命令集成

`package.json` 的 `codegen` 脚本 SHALL 依次执行 `pnpm gen-proto`（buf generate）和 `pnpm scan`。
`build` 脚本 SHALL 在 TypeScript 编译前先执行 `codegen`。

#### Scenario: pnpm build 包含 codegen
- **WHEN** `pnpm build` 执行
- **THEN** SHALL 先运行 `buf generate`，再运行 `scan-proto.ts`，最后运行 `tsc`

### Requirement: 依赖配置

- `@bufbuild/protobuf` SHALL 为 runtime dependency
- `@bufbuild/buf` 和 `@bufbuild/protoc-gen-es` SHALL 为 devDependency
- `protobufjs` SHALL 被完全移除
