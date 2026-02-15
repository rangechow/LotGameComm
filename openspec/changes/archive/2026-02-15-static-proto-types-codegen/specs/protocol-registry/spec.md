# protocol-registry Specification

## Purpose

管理 protobuf-es 消息 Schema 与 WsMsgCmd ID 的静态绑定关系。使用 protobuf-es 生成的 `DescMessage` 替代 protobufjs 的 `protobuf.Type`。

## Requirements

### Requirement: initializeProtocolRegistry 静态绑定

`initializeProtocolRegistry(config?)` SHALL 从自动生成的 `msgSchemaMap` 和 `WsMsgCmd` 构建绑定关系。

- SHALL 不再接受 `protoPath` 或 `protoDefinition` 参数
- SHALL 使用 `msgSchemaMap`（从 `msg-schema-map.ts` 导入）获取 protobuf-es Schema
- SHALL 使用 `msgCmdToMessageName`（从 `msg-cmd-map.ts` 导入）辅助查找
- 如果未手动调用，查询 API SHALL 自动触发初始化（使用默认配置）

#### Scenario: 默认初始化
- **WHEN** `initializeProtocolRegistry()` 被调用
- **THEN** SHALL 为所有 `WsMsgCmd` 中的消息建立绑定
- **AND** 每个绑定 SHALL 包含 `messageName`, `msgCmd`, `schema` (DescMessage), `packageName`

### Requirement: MessageBinding 使用 DescMessage

`MessageBinding` 接口 SHALL 使用 `schema: DescMessage` 字段（来自 `@bufbuild/protobuf`）替代旧的 `messageType: protobuf.Type`。

#### Scenario: MessageBinding 结构
- **WHEN** 通过 `getBinding('TextRequest')` 获取绑定
- **THEN** 返回的 binding SHALL 包含 `schema` 字段，类型为 `DescMessage`
- **AND** schema SHALL 可用于 `create(schema, data)`, `toBinary(schema, msg)`, `fromBinary(schema, bytes)`

### Requirement: 双向查找

- `getMessageName(msgCmd)` SHALL 返回对应的消息名，未找到返回 `undefined`
- `getMsgCmd(messageName)` SHALL 返回对应的 msgCmd，未找到返回 `undefined`
- `getBinding(name)` SHALL 返回完整的 MessageBinding
- `getBindingByMsgCmd(cmd)` SHALL 通过 msgCmd 查找 MessageBinding
- `getAllBindings()` SHALL 返回所有绑定的数组

### Requirement: 已删除的模块

- `proto-registry.ts`（ProtoRegistry 类）SHALL 被删除
- `proto-helper.ts`（initializeProtoRegistry 等）SHALL 被删除
- 不再有运行时 `protobuf.Root.fromJSON()` 或 `lookupType()` 调用
