## 1. protocol 接口层（@rangechow/protocol）

- [x] 1.1 `IProtocolCodec` 接口新增 `serializeBytes(msgType: number, pbBytes: Uint8Array): string | ArrayBuffer` 方法声明
- [x] 1.2 `IProtocolCodec` 接口移除 `createCoordinateMessage` 方法声明
- [x] 1.3 `MessageProtocol` 基类（如有实现 `createCoordinateMessage`）同步移除

## 2. game-protocol 层（@rangechow/game-protocol）

- [x] 2.1 `protocol-registry.ts` 新增 `getMessageType(messageName: string): protobuf.Type` 函数，从 binding 中返回 `messageType`，未注册时抛错
- [x] 2.2 `game-protocol/index.ts` 导出 `getMessageType`
- [x] 2.3 `GameProtocolCodec.serialize()` 修改：当 `message.data` 具有 `$type` 属性时，使用 `message.data.$type.name` 查 binding 并直接 encode（跳过 `messageType.create()`）
- [x] 2.4 `GameProtocolCodec` 新增 `serializeBytes(msgType: number, pbBytes: Uint8Array): ArrayBuffer` 方法，使用 `encodeWsFrame` 封装帧头
- [x] 2.5 `GameProtocolCodec` 移除 `createCoordinateMessage` 方法
- [x] 2.6 `message-sender.ts` 清理：移除 `MESSAGE_NAME_SYMBOL`、`markMessageName`、`getMessageNameFromObject`；更新 `createMsg` 和 `send` 使用 `$type.name` 替代自定义标记

## 3. network 层（@rangechow/network）

- [x] 3.1 `NetworkModule.sendMessage` 签名改为 `sendMessage(message: protobuf.Message): boolean`，内部通过 `message.$type.name` 提取消息名，构造 `ProtocolMessage` 传入 codec
- [x] 3.2 `NetworkModule` 新增 `sendBytes(msgType: number, pbBytes: Uint8Array): boolean`，调用 `codec.serializeBytes()` 封帧后通过 transport 发送
- [x] 3.3 `NetworkModule` 移除 `sendCoordinates` 方法
- [x] 3.4 `NetworkModule.sendMessage` 新增运行时校验：检查 `message.$type` 存在性，不存在时 warn 并返回 false

## 4. 前端适配（NetDemo）

- [x] 4.1 `ClickNetworkSender.ts` 改为：`import { getMessageType }` → 获取 `ClickCoordinateRequest` Type → `.create()` → 填字段 → `networkModule.sendMessage(msg)`
- [x] 4.2 `ClickNetworkSender.ts` 中移除对 `sendCoordinates` 的调用（如有）

## 5. 清理与验证

- [x] 5.1 检查并移除所有对旧 `sendMessage(type, data)` 签名的调用
- [x] 5.2 检查并移除所有对 `createCoordinateMessage` 的调用
- [x] 5.3 构建验证：`game-protocol`、`protocol`、`network` 三个包均无 TS 编译错误
- [x] 5.4 运行现有测试确保无回归
