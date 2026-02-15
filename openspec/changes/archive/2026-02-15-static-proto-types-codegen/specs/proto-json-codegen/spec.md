# proto-json-codegen Specification

## Purpose

**[DEPRECATED - 已被 protobuf-es-codegen / static-proto-types 取代]**

此能力已被移除。不再使用 `gen-proto-json.ts` 生成 JSON 中间格式，改为使用 `buf generate` + `@bufbuild/protoc-gen-es` 直接生成强类型 TypeScript 代码。

## Requirements

此 spec 中的所有 requirements 均已废弃，被 `static-proto-types` spec 取代。

### 已删除的文件
- `scripts/gen-proto-json.ts`
- `src/proto/netdemo-proto.json`
- `src/proto/netdemo-proto.d.ts`
- `src/proto-registry.ts`
- `src/proto-helper.ts`
