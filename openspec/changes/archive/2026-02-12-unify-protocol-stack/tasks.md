## 1. game-protocol 包 - 新增 GameProtocolCodec

- [x] 1.1 在 game-protocol/package.json 中添加 `@rangechow/protocol` 和 `@rangechow/game-events` 为 peerDependency
- [x] 1.2 新增 `game-protocol/src/game-protocol-codec.ts`，实现 `IProtocolCodec` 接口的 `GameProtocolCodec` 类
  - constructor 接受可选 `IEventBus<ProtocolEvents>`
  - serialize: ProtocolMessage → 通过 protocol-registry 的 getBinding(msg.type) 查找 binding → protobuf encode → encodeWsFrame → ArrayBuffer
  - deserialize: ArrayBuffer → decodeWsFrame → getBindingByMsgType → protobuf decode → ProtocolMessage
  - serializeAndEmit / receiveAndDeserialize: 包装 serialize/deserialize，错误时 emit protocol-error 或 log
  - getFormat: 返回 'protobuf'
  - validate: 检查 msg.type 在 registry 中有绑定
  - wrap: 添加 timestamp
  - createCoordinateMessage: 创建坐标消息
  - destroy: 清理
- [x] 1.3 在 game-protocol/src/index.ts 中导出 `GameProtocolCodec`
- [ ] 1.4 编写 GameProtocolCodec 单元测试

## 2. protocol 包 - 移除 ProtobufProtocol

- [x] 2.1 删除 `protocol/src/protobuf-protocol.ts`
- [x] 2.2 从 `protocol/src/index.ts` 移除 ProtobufProtocol 的导出
- [x] 2.3 修改 `protocol/src/protocol-factory.ts`，移除对 protobuf 类型的支持，createProtocol('protobuf') 抛出错误提示使用 GameProtocolCodec
- [x] 2.4 删除 `protocol/tests/protobuf-protocol.test.ts`
- [x] 2.5 更新 protocol-factory 测试中与 protobuf 相关的用例

## 3. network 包 - 统一 codec 流程

- [x] 3.1 修改 `network/src/application/network-module.ts` 的 `handleIncomingMessage`：移除 ArrayBuffer 的硬编码帧头解析，所有数据统一走 `codec.receiveAndDeserialize()`
- [x] 3.2 `handleIncomingMessage` 中：如果 codec 返回有效 ProtocolMessage 则 emit 'message'；返回 null 则 emit 'raw-message' 作为 fallback（传递原始数据）
- [x] 3.3 更新 `network/src/types/index.ts` 中 `raw-message` 事件签名（从 `(msgType: number, data: ArrayBuffer)` 改为 `(data: string | ArrayBuffer)`）

## 4. transport 包 - 废弃移除

- [x] 4.1 从 pnpm-workspace.yaml 中移除 transport 包
- [x] 4.2 删除 `packages/transport/` 目录
- [x] 4.3 确认无其他包引用 @rangechow/transport

## 5. 前端 NetDemo - 适配变更

- [x] 5.1 修改 App.ts：当使用 protobuf 模式时，使用 GameProtocolCodec 替代 TextProtocol 作为 codec 注入 NetworkModule
- [x] 5.2 修改 ClickNetworkSender.ts：使用标准 `sendMessage()` 替代 `sendRaw(send(createMsg(...)))`，使用 `on('message')` 替代 `on('raw-message')` 接收解码后的消息
- [x] 5.3 更新 game.config.ts 中 proto registry 初始化逻辑（如需要）

## 6. 后端 easy_server - 确认兼容

- [x] 6.1 确认 gateway 直接使用 game-protocol 底层 API（createMsg/send/decodeWsFrame），不受 GameProtocolCodec 新增影响
- [x] 6.2 确认 easy_server/packages/protocol 中 re-export 的 ws-codec 接口不变

## 7. 验证

- [x] 7.1 pnpm install 无循环依赖警告
- [x] 7.2 pnpm -r run build 全量编译通过
- [ ] 7.3 GameProtocolCodec 单元测试通过
- [ ] 7.4 前端 NetDemo 可通过 protobuf 模式发送/接收消息
