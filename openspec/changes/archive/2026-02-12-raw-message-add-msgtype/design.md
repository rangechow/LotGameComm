## Context

`@rangechow/network` 的 `raw-message` 事件当前只抛出 `ArrayBuffer`。二进制帧的 `msgType` 嵌在 WS frame header（offset 3, 2 bytes BE），但 network 层没有提取。业务层每次收到消息都要自行解析 header，或通过 `receiveOnce` 逐个尝试匹配。

网络模块不依赖 `@rangechow/game-protocol`，WS frame 格式定义在 game-protocol 的 `ws-codec.ts` 中。

## Goals / Non-Goals

**Goals:**
- `raw-message` 事件签名变为 `(msgType: number, data: ArrayBuffer)`，`msgType` 在前
- network 层从二进制数据中提取 `msgType` 后一并 emit
- 不引入 network 对 game-protocol 的包依赖

**Non-Goals:**
- 不在 network 层做 protobuf decode（那是 game-protocol 的职责）
- 不改变 WS frame 帧格式本身
- 不处理非法帧的恢复（保持现有行为：非 ArrayBuffer 走 codec 路径）

## Decisions

### 1. 在 network 层内联读取 msgType 而非引入 game-protocol 依赖

**选择**: `handleIncomingMessage` 中直接用 `DataView.getUint16(3)` 读取 msgType。

**理由**: WS frame 的 header 布局（magic 2B + version 1B + msgType 2B + bodyLen 4B）是前后端共享的二进制协议约定。读取 2 个字节不需要引入整个 game-protocol 包，保持 network 层的轻量和协议无关性。

**替代方案**:
- 让 network 依赖 game-protocol 并调用 `decodeWsFrame` → 引入循环或重依赖，违背分层
- 抽取 ws-codec 为独立包 → 过度工程，只需要读 2 bytes

### 2. msgType 放在回调第一个参数

**选择**: `(msgType: number, data: ArrayBuffer)` 而非 `(data: ArrayBuffer, msgType: number)`。

**理由**: 业务层通常先根据 msgType 判断消息类型做分发，再按需 decode payload。msgType 在前符合使用习惯。

### 3. header 不合法时 msgType 传 -1

**选择**: 若 ArrayBuffer 长度不足 5 字节（无法读取 msgType），仍 emit 事件但 `msgType` 为 `-1`。

**理由**: 保持向前兼容，不因 header 解析失败而丢弃消息。业务层可通过 `msgType === -1` 判断异常帧。

## Risks / Trade-offs

- **[Risk] 内联的 offset 常量与 game-protocol 的帧格式不同步** → 帧格式是稳定的二进制协议约定，变更频率极低；如果帧格式变更，两边需同步更新。可用注释标注约定来源。
- **[Risk] Breaking change 影响所有 raw-message 消费者** → 消费者数量有限（当前仅 ClickNetworkSender），且 TypeScript 类型检查会在编译时暴露所有未适配的地方。
