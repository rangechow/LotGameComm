## 1. Network 类型定义变更

- [x] 1.1 修改 `NetworkEvents['raw-message']` 签名为 `(msgType: number, data: ArrayBuffer) => void`（`packages/network/src/types/index.ts`）

## 2. Network 模块实现

- [x] 2.1 修改 `NetworkModule.handleIncomingMessage`：从 ArrayBuffer 用 DataView 读取 offset 3 的 2 bytes msgType，不足 5 字节时传 -1（`packages/network/src/application/network-module.ts`）

## 3. 消费者适配

- [x] 3.1 更新 `ClickNetworkSender.onRawMessage` 签名，接受 `(msgType: number, data: ArrayBuffer)`（`NetDemo/assets/scripts/ClickNetworkSender.ts`）
- [x] 3.2 更新 `message-receiver.ts` 文档中 `raw-message` 事件的使用示例（`packages/game-protocol/src/message-receiver.ts`）

## 4. 构建验证

- [x] 4.1 构建 `@rangechow/network` 确认无类型错误
