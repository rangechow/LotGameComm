## Context

game-shared monorepo 中存在两套独立的编解码体系：

1. **protocol 包**：提供 `IProtocolCodec` 接口及 JSON/Text/ProtobufProtocol 三种实现。其中 ProtobufProtocol 使用自定义帧格式 `[version 1B][typeLen 2B][type NB][dataLen 4B][data MB]`，且不依赖 protobufjs，只有通用的 encode/decode handler 注册机制。

2. **game-protocol 包**：基于 protobufjs 提供游戏消息的 protobuf 编解码，使用 WS 帧格式 `[magic 2B][version 1B][msgType 2B][bodyLen 4B][body NB]`，附带 proto-registry（.proto 文件管理）、protocol-registry（messageName ↔ msgType 绑定）、message-sender/receiver 等完整能力。

3. **network 包**：通过 `IProtocolCodec` 接口调用 codec，但 `handleIncomingMessage` 中对 ArrayBuffer 数据硬编码了 WS 帧头解析逻辑（提取 msgType），绕过了 codec 层。

4. **transport 包**：仅有 `WebSocketState`、`ReconnectConfig` 等类型定义，无实现代码，与 network 内部的 WebSocketTransport 重复且无引用关系。

**前端现状**：App.ts 使用 TextProtocol + NetworkModule 组装网络模块；ClickNetworkSender 绕过 NetworkModule 的 codec 层，直接使用 game-protocol 的 `createMsg/send` 生成 WS 帧，通过 `networkModule.sendRaw()` 发送；接收时监听 `raw-message` 事件并用 `receiveOnce` 解码。

**后端现状**：easy_server gateway 直接使用 game-protocol 的 `createMsg/send/decodeWsFrame` 进行 WS 帧编解码，不使用 network 包。

## Goals / Non-Goals

**Goals:**
- `game-protocol` 提供 `GameProtocolCodec` 类，实现 `IProtocolCodec` 接口，使 protobuf 编解码能通过 network 的标准 codec 流程工作
- NetworkModule 的 `handleIncomingMessage` 统一走 codec 层，不再硬编码帧头解析
- 移除 protocol 包中的 `ProtobufProtocol`（其帧格式与 game-protocol 不兼容，无实际使用）
- 废弃移除 transport 包
- 前端 ClickNetworkSender 使用标准的 `sendMessage` / `on('message')` 流程，不再绕过 codec 层
- 后端 gateway 不受影响（不使用 network 包，直接使用 game-protocol 的底层 API）

**Non-Goals:**
- 不改变 game-protocol 内部的 ws-codec 帧格式和 proto-registry/protocol-registry 机制
- 不改变后端 easy_server 的架构（后端直接使用 game-protocol 底层 API 是合理的）
- 不引入新包
- 不改变 JSON/Text 协议的工作方式

## Decisions

### D1: GameProtocolCodec 作为适配器放在 game-protocol 包中

**选择**: 在 `@rangechow/game-protocol` 中新增 `GameProtocolCodec` 类，实现 `IProtocolCodec` 接口

**理由**:
- game-protocol 拥有 protobufjs 依赖和所有 proto 编解码能力
- 适配器需要了解 game-protocol 内部的 registry、ws-codec 等模块
- 放在 game-protocol 中避免其他包引入 protobufjs 依赖
- game-protocol 添加 `@rangechow/protocol` 作为 peerDependency（仅需 `IProtocolCodec` 类型）

### D2: IProtocolCodec 接口方法映射

GameProtocolCodec 对 IProtocolCodec 接口的映射：

| IProtocolCodec 方法 | GameProtocolCodec 实现 |
|---|---|
| `serialize(msg)` | 通过 protocol-registry 查找 binding，protobuf encode + encodeWsFrame |
| `deserialize(data)` | decodeWsFrame + 通过 binding 查找 messageName + protobuf decode |
| `serializeAndEmit(msg)` | serialize 包装，错误处理 |
| `receiveAndDeserialize(data)` | deserialize 包装，错误处理 |
| `getFormat()` | 返回 `'protobuf'` |
| `validate(msg)` | 检查 msg.type 在 registry 中有绑定 |
| `wrap(msg)` | 添加 timestamp |
| `createCoordinateMessage(x,y)` | 创建 ClickCoordinateRequest 消息（或通用坐标消息） |
| `destroy()` | 清理资源 |

**关键设计**：`serialize` 输出 `ArrayBuffer`（WS 帧），`deserialize` 输入 `ArrayBuffer`。ProtocolMessage.type 字段存储 protobuf messageName（如 `'ClickCoordinateRequest'`），ProtocolMessage.data 字段存储解码后的 plain object。

### D3: NetworkModule 统一走 codec 的处理逻辑

**选择**: 修改 `handleIncomingMessage`，ArrayBuffer 数据也走 `codec.receiveAndDeserialize`，不再硬编码帧头解析

**理由**:
- 编解码是 codec 的职责，NetworkModule 不应了解帧格式细节
- 统一后，前端可以使用标准的 `on('message')` 接收解码后的消息，不需要 `on('raw-message')` + 手动解码

**`raw-message` 事件保留**：作为底层逃逸机制，仅在 codec 解码失败或返回 null 时触发，传递原始数据。

### D4: 移除 ProtobufProtocol 而非保留

**选择**: 从 protocol 包中移除 `ProtobufProtocol` 类

**理由**:
- 其帧格式（version+typeLen+type+dataLen+data）与 game-protocol 的 WS 帧格式不兼容
- 无实际使用场景（前端使用 TextProtocol，protobuf 场景使用 game-protocol）
- 保留两套 protobuf 实现会增加混淆
- `ProtocolFactory` 的 `createProtocol('protobuf')` 也一并移除

### D5: 废弃 transport 包

**选择**: 完整移除 `@rangechow/transport` 包

**理由**:
- 仅有类型定义（WebSocketState、ReconnectConfig 等），无实现代码
- network 包内部的 WebSocketTransport 已有完整实现和类型
- 无任何包引用它
- 如果未来需要传输层抽象，应基于 network 的实际实现提取

## Risks / Trade-offs

- **[Breaking Change - protocol]** → 移除 ProtobufProtocol 和 ProtocolFactory 对 protobuf 的支持。风险低：当前无使用者
- **[Breaking Change - network]** → `raw-message` 事件行为变化：从"所有 ArrayBuffer 触发"变为"codec 解码失败时触发"。风险中：前端 ClickNetworkSender 当前依赖此行为，需同步修改
- **[game-protocol 新增 peerDependency]** → game-protocol 添加 @rangechow/protocol 作为 peer 依赖。风险低：仅需接口类型
- **[transport 包移除]** → 需要从 monorepo 配置中移除。风险低：无使用者
