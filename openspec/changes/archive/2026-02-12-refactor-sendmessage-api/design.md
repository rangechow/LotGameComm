## Context

当前 `NetworkModule.sendMessage(type: string, data: any)` 封装了 protobuf 对象的创建和序列化过程，调用方只能传入消息名字符串和 plain object。`game-protocol` 包中 `message-sender.ts` 使用自定义的 `MESSAGE_NAME_SYMBOL` 机制在 message 对象上标记类型名，但实际上 protobufjs 的 `Message` 实例天然携带 `$type.name` 属性，可直接用于类型识别。

涉及三个包的改动：
- `@rangechow/protocol`：`IProtocolCodec` 接口层
- `@rangechow/game-protocol`：`GameProtocolCodec` 实现 + protocol-registry
- `@rangechow/network`：`NetworkModule` facade 层

## Goals / Non-Goals

**Goals:**

- 开发者可通过 `getMessageType(name)` 从 registry 获取 `protobuf.Type`，调用 `.create()` 创建 message 实例并手动填字段
- `NetworkModule.sendMessage` 接受 `protobuf.Message` 实例，内部通过 `$type.name` 自动提取消息名完成序列化
- `NetworkModule.sendBytes(msgType, pbBytes)` 支持传入 msgType + 已编码 pb body，由 codec 封装帧头后发送（gateway 跨协议转发场景）
- 移除自定义的 `markMessageName` / `MESSAGE_NAME_SYMBOL` 机制
- 移除业务特定的 `sendCoordinates` / `createCoordinateMessage`

**Non-Goals:**

- 不改变接收侧逻辑（`handleIncomingMessage` / `receiveAndDeserialize` 保持不变）
- 不引入 pbjs/pbts 静态类型生成（保持 protobufjs 动态模式）
- 不改变 WS 帧格式
- 不处理 server→server 内部协议的帧格式定义（那是独立的协议层职责）

## Decisions

### Decision 1: 使用 protobufjs 原生 `$type.name` 替代自定义 Symbol 标记

**选择**: 直接使用 `message.$type.name` 获取消息名

**替代方案**: 保留 `MESSAGE_NAME_SYMBOL` 自定义标记机制

**理由**: protobufjs 通过 `Type.create()` 创建的每个 Message 实例都自带 `$type` 属性（指向 `protobuf.Type`），`$type.name` 即消息名。无需维护额外的标记机制，减少代码复杂度，且与 protobufjs 生态一致。

### Decision 2: `sendMessage` 接受 protobuf.Message 而非 ProtocolMessage

**选择**: `sendMessage(message: protobuf.Message): boolean`

**替代方案 A**: 保持 `sendMessage(type: string, data: any)` 并新增 `sendProtoMessage(msg)`

**替代方案 B**: 重载 `sendMessage` 同时支持两种签名

**理由**: 一步到位改为只接受 pb Message，语义清晰。保留旧签名会导致两种用法并存，增加维护负担。这是 BREAKING change 但影响范围有限（当前仅 NetDemo 前端一处调用）。

### Decision 3: `sendBytes` 通过 codec 层封帧

**选择**: `NetworkModule.sendBytes(msgType, pbBytes)` 内部调用 `codec.serializeBytes(msgType, pbBytes)` 封装帧头，再通过 transport 发送

**替代方案**: `sendBytes` 直接调用 `encodeWsFrame` 绕过 codec

**理由**: 保持分层一致性。NetworkModule 不应直接依赖具体帧格式实现（`encodeWsFrame`），帧封装是 codec 的职责。这样当 server→server 使用不同协议帧格式时，只需切换 codec 实现即可。

### Decision 4: `getMessageType` 放在 protocol-registry 模块并从 game-protocol 导出

**选择**: 在 `protocol-registry.ts` 中新增 `getMessageType(messageName): protobuf.Type`，通过 `game-protocol/index.ts` 导出

**理由**: `protocol-registry` 已管理所有 binding 信息（包括 `protobuf.Type`），`getMessageType` 是对 `getBinding` 的简化封装，逻辑上属于同一模块。

### Decision 5: IProtocolCodec 接口新增 serializeBytes，移除 createCoordinateMessage

**选择**:
- 新增 `serializeBytes(msgType: number, pbBytes: Uint8Array): string | ArrayBuffer`
- 移除 `createCoordinateMessage`

**理由**: `serializeBytes` 是通用的帧封装能力，适用于任何 codec 实现。`createCoordinateMessage` 是业务特定的便捷方法，不应存在于通用接口中。

## Risks / Trade-offs

**[Risk] BREAKING change 影响现有调用方** → 影响范围有限：当前仅 `ClickNetworkSender` 一处调用 `sendMessage`，同步修改即可。同时 `sendCoordinates` 的移除也需更新调用方。

**[Risk] protobufjs `$type` 属性可能在非 Type.create() 创建的对象上不存在** → 通过文档和运行时校验明确：`sendMessage` 只接受 `Type.create()` 产出的实例，内部检查 `$type` 存在性并给出清晰错误提示。

**[Trade-off] 失去 plain object 直接发送的便捷性** → 开发者需多一步 `getMessageType` + `.create()`。但换来的是原生 protobuf 开发体验和字段校验能力，值得。

**[Trade-off] `sendMessage` 不再支持 JSON/Text 协议** → 新签名与 protobuf 强绑定。如果未来需要支持其他协议格式的消息发送，需要另行设计。当前项目只使用 protobuf 协议，不构成实际问题。
