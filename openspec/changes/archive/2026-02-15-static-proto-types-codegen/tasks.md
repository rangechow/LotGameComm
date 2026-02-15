## Tasks

### ✅ Phase 1: 依赖替换与代码生成配置 [DONE]
- [x] 移除 `protobufjs` 依赖，安装 `@bufbuild/protobuf`, `@bufbuild/protoc-gen-es`, `@bufbuild/buf`
- [x] 创建 `buf.yaml` 和 `buf.gen.yaml` 配置文件
- [x] 运行 `buf generate` 生成 protobuf-es TypeScript 代码到 `src/proto/generated/`

### ✅ Phase 2: 扫描脚本重写 [DONE]
- [x] 重写 `scan-proto.ts`：使用正则解析替代 protobufjs，额外生成 `msg-schema-map.ts`
- [x] 验证 `msg-types.ts`, `msg-cmd-map.ts`, `msg-schema-map.ts` 正确生成

### ✅ Phase 3: 核心模块重写 [DONE]
- [x] 重写 `protocol-registry.ts`：使用 protobuf-es DescMessage 替代 protobuf.Type
- [x] 重写 `message-sender.ts`：新增 `sendMsg<T>()`, `createMsg<T>()` 强类型 API
- [x] 重写 `message-receiver.ts`：使用 `fromBinary()` 解码，新增 `receiveOnce<T>()` API
- [x] 重写 `game-protocol-codec.ts`：使用 `create/toBinary/fromBinary` 替代 protobufjs API

### ✅ Phase 4: 清理与导出 [DONE]
- [x] 删除 `gen-proto-json.ts`, `netdemo-proto.json`, `netdemo-proto.d.ts`, `proto-registry.ts`, `proto-helper.ts`
- [x] 更新 `index.ts`：导出 Schema/Types/create/toBinary/fromBinary/msgSchemaMap
- [x] 更新 `package.json`：scripts（codegen = gen-proto + scan）、移除旧 exports

### ✅ Phase 5: 测试与构建验证 [DONE]
- [x] 重写集成测试（12 tests 全部通过）
- [x] TypeScript 编译通过（`tsc --noEmit`）
- [x] 完整构建通过（`pnpm build`：codegen → tsc ESM → tsc CJS）

### ✅ Phase 6: openspec 更新 [DONE]
- [x] 创建 `static-proto-types` spec
- [x] 更新 `proto-json-codegen` spec（标记废弃）
- [x] 更新 `protocol-registry` spec
- [x] 更新 `game-protocol-codec` spec
