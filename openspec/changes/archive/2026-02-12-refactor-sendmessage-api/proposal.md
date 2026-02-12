## Why

当前 `NetworkModule.sendMessage(type: string, data: any)` 要求调用方传入消息名字符串和 plain object，由 NetworkModule/Codec 内部创建 protobuf 对象并序列化。这带来两个问题：

1. **开发者无法直接操作原生 protobuf 对象**：不能像标准 protobuf 开发流程那样——获取 pb Type、创建 message 实例、手动填字段、再发送。当前只能传 plain object，丧失了 protobuf 的字段校验能力和原生开发体验。
2. **服务端 gateway 缺少跳过 pb 编解码的转发能力**：server→server 和 server→client 使用不同的应用层协议（帧头格式不同），但 pb body 是相同的。gateway 转发时需要做协议帧的转换（拆旧帧头、封新帧头），但不需要 decode/re-encode pb body。当前没有提供传入 msgType + 已编码 pb bytes 直接封帧发送的方式，只能走完整的 codec serialize 流程。

## What Changes

- `game-protocol` 包新增 `getMessageType(messageName)` 函数，从 protocol-registry 中按名字获取 `protobuf.Type`，开发者通过它创建 message 实例并手动填充字段
- **BREAKING**: `NetworkModule.sendMessage` 签名从 `sendMessage(type: string, data: any)` 变更为 `sendMessage(message: protobuf.Message)` —— 接受由 `protobuf.Type.create()` 创建的 protobuf message 实例
- `NetworkModule` 内部通过 protobufjs 原生的 `message.$type.name` 提取消息名，查 registry 完成 binding 查找和序列化，不再依赖自定义的 `markMessageName` / `MESSAGE_NAME_SYMBOL` 机制
- `NetworkModule` 新增 `sendBytes(msgType: number, pbBytes: Uint8Array)` 方法：传入 msgType 和已编码的 pb body bytes，由 NetworkModule 通过 codec 层用当前协议的帧格式封装帧头后发送，跳过 pb encode/decode 环节（用于 gateway 跨协议转发场景）
- 移除 `NetworkModule.sendCoordinates` 便捷方法（业务特定逻辑不应存在于通用网络层）
- 移除 `IProtocolCodec.createCoordinateMessage` 及 `GameProtocolCodec.createCoordinateMessage`（同上理由）
- 移除 `message-sender.ts` 中的 `markMessageName` / `getMessageNameFromObject` / `MESSAGE_NAME_SYMBOL` 机制（由 protobufjs 原生 `$type` 替代）

期望的前端调用方式：
```ts
import { getMessageType } from '@rangechow/game-protocol';

const ClickCoordinateRequest = getMessageType('ClickCoordinateRequest');
const msg = ClickCoordinateRequest.create();
msg.x = 100;
msg.y = 200;
networkModule.sendMessage(msg);
```

期望的 gateway 转发方式：
```ts
// gateway 收到后端消息，解出 msgType 和 pb body（不 decode pb）
const { msgType, body } = decodeInternalFrame(rawData);
// 用客户端协议帧格式封装后发送，跳过 pb encode/decode
networkModule.sendBytes(msgType, body);
```

## Capabilities

### New Capabilities

_无新增 capability_

### Modified Capabilities

- `network-module`: `sendMessage` 签名变更为接受 `protobuf.Message` 实例（内部通过 `$type.name` 提取消息名）；新增 `sendBytes(msgType, pbBytes)` 方法支持跳过 pb 编解码的帧封装发送；移除 `sendCoordinates` 便捷方法
- `game-protocol-codec`: `serialize` 需支持从 `protobuf.Message` 实例的 `$type.name` 提取类型信息完成序列化；新增 `serializeBytes(msgType, pbBytes)` 方法支持仅封装帧头；移除 `createCoordinateMessage`

## Impact

- **game-shared/packages/game-protocol**: 新增 `getMessageType` 导出函数；清理 `message-sender.ts` 中的自定义标记机制
- **game-shared/packages/network**: `NetworkModule.sendMessage` 签名变更，所有调用方需适配；新增 `sendBytes` 方法
- **game-shared/packages/protocol**: `IProtocolCodec` 接口移除 `createCoordinateMessage` 方法声明；新增 `serializeBytes` 方法声明
- **NetDemo 前端**: `ClickNetworkSender` 改为 `getMessageType` → `.create()` → 填字段 → `sendMessage(msg)` 模式
- **easy_server gateway**: 可利用 `sendBytes` 实现跨协议转发时跳过 pb 编解码
