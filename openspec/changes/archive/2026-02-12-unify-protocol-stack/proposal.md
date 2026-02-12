## Why

game-shared 中的网络协议栈存在架构分裂：`@rangechow/network` 仅能通过 `@rangechow/protocol` 包的 `IProtocolCodec` 接口使用 JSON/Text 协议，而 `@rangechow/game-protocol`（基于 protobuf 的游戏协议）自行实现了 WS 帧编解码（`ws-codec.ts`），与 network 模块完全独立，无法作为应用层编解码器接入。同时 `@rangechow/transport` 包仅有类型定义，与 network 内部的 WebSocketTransport 重复且未被引用。需要统一协议栈，让 network 成为真正的统一门面。

## What Changes

- **NEW**: `@rangechow/game-protocol` 实现 `IProtocolCodec` 接口，新增 `GameProtocolCodec` 适配器类，内部复用已有的 `ws-codec`、`proto-registry`、`protocol-registry` 等模块
- **BREAKING**: 移除 `@rangechow/protocol` 中的 `ProtobufProtocol` 类（其通用二进制帧格式与 game-protocol 的帧格式不兼容，且无实际使用场景）
- **BREAKING**: 废弃并移除 `@rangechow/transport` 包（仅有类型定义，与 network 内部重复，无外部引用）
- **BREAKING**: `@rangechow/network` 的 `NetworkModule` 中移除对 raw binary message 的自定义帧头解析逻辑（magic+version+msgType+bodyLen），该职责由 `GameProtocolCodec` 承担
- 更新 `@rangechow/game-protocol` 的 `package.json`，添加对 `@rangechow/protocol` 的 peerDependency（仅需 `IProtocolCodec` 接口类型）
- 更新前端 NetDemo 项目，protobuf 模式下使用 `GameProtocolCodec` 作为编解码器注入 NetworkModule
- 更新后端 easy_server 项目，适配帧编解码变更（如有使用 game-protocol 的场景）

## Capabilities

### New Capabilities
- `game-protocol-codec`: GameProtocolCodec 适配器类，将 game-protocol 的 protobuf 编解码能力封装为 IProtocolCodec 接口实现，使 network 模块可以透明使用 protobuf 协议

### Modified Capabilities
- `protocol-factory-interface`: 移除 ProtobufProtocol 实现，ProtocolFactory 不再支持 'protobuf' 类型的自动创建，protobuf 场景由 game-protocol-codec 承担
- `network-module`: 移除 NetworkModule 中的 raw binary 帧头解析逻辑，raw message 处理交由编解码器

## Impact

- **game-shared/packages/game-protocol**: 新增 `GameProtocolCodec` 类，添加 `@rangechow/protocol` peerDependency
- **game-shared/packages/protocol**: 移除 `ProtobufProtocol` 类及相关测试，更新 ProtocolFactory
- **game-shared/packages/network**: 移除 raw binary 帧头解析，简化 NetworkModule
- **game-shared/packages/transport**: 整个包废弃移除
- **NetDemo 前端**: 更新网络模块初始化代码，protobuf 模式使用 GameProtocolCodec
- **easy_server 后端**: 检查并适配 game-protocol 的变更（ws-codec 对外接口不变则无需修改）
- **依赖关系**: game-protocol → protocol (peer, 接口类型) + game-events; network → protocol (peer, 接口类型) + game-events; 无循环依赖
