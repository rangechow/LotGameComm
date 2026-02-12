## Why

当前 `NetworkEvents` 的 `raw-message` 事件只抛出 `(data: ArrayBuffer)`，业务层收到后需要自行解析 WS frame header 才能拿到 `msgType`，然后才能根据 `msgType` 找到对应的 protobuf message 进行 decode。这导致每个消费者都重复做 header 解析，且 network 层本来就已经拿到了二进制数据，完全可以顺手提取 `msgType` 一并抛出。

## What Changes

- **BREAKING**: `NetworkEvents['raw-message']` 签名从 `(data: ArrayBuffer) => void` 变更为 `(msgType: number, data: ArrayBuffer) => void`（msgType 在前，业务层先按类型分发再 decode payload）
- `NetworkModule.handleIncomingMessage` 在 emit `raw-message` 前，从 ArrayBuffer 的固定偏移量（offset 3, 2 bytes big-endian）提取 `msgType`
- network 包不引入对 `game-protocol` 的依赖，仅做最小化的 header 字段读取（2 bytes at offset 3）
- 所有现有 `raw-message` 消费者需要适配新签名（第一个参数变为 `msgType`，第二个为 `data`）

## Capabilities

### New Capabilities
- `raw-message-msgtype`: network 层 `raw-message` 事件携带 `msgType`，使业务层无需重复解析 WS frame header

### Modified Capabilities
<!-- 无现有 spec 需要修改 -->

## Impact

- **`@rangechow/network`**: `NetworkEvents` 类型定义变更（breaking），`NetworkModule.handleIncomingMessage` 实现变更
- **`NetDemo` 前端**: `ClickNetworkSender.onRawMessage` 需要适配新签名
- **`game-protocol`**: `message-receiver.ts` 文档中的 `raw-message` 使用示例需更新
- **API 兼容性**: 这是一个 breaking change，所有监听 `raw-message` 的代码都需要更新回调签名
