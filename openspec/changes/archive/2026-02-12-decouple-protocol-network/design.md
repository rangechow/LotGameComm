## Context

game-shared monorepo 中 `@rangechow/network` 与 `@rangechow/protocol` 存在中等偏高耦合。network 包 re-export 了 protocol 的具体类（JsonProtocol、TextProtocol 等），内部持有 ProtocolFactory 具体类，并通过 `createNetworkModule` 承担协议创建职责。

当前依赖方向：`network → protocol`（network 直接导入并使用 protocol 具体类）

## Goals / Non-Goals

**Goals:**
- NetworkModule 仅通过 `IProtocolCodec` 接口与协议层交互，不依赖任何 protocol 具体类
- 协议创建和组装职责移至 protocol 包中的组合函数 `createProtocolAwareNetwork`
- 定义 `IProtocolFactory` 接口，使协议工厂可替换
- 保持使用方的便利性：通过单一组合函数即可创建完整的 NetworkModule

**Non-Goals:**
- 不引入独立的 abstraction 包（过度设计）
- 不改变 protocol 包内部的协议实现（JsonProtocol、TextProtocol 等）
- 不改变 WebSocketTransport 传输层实现
- 不影响后端 easy_server（后端不使用 network 包）

## Decisions

### D1: 采用方案 B（完全解耦），而非方案 A（最小改动）或方案 C（抽象层）

**选择**: 方案 B - NetworkModule 移除 protocol 创建职责，protocol 包提供组合函数

**理由**:
- 方案 A 仍保留 createNetworkModule 内直接实例化 ProtocolFactory，解耦不彻底
- 方案 C 需要新增 abstraction 包，增加了不必要的包管理复杂度
- 方案 B 在两者之间取得平衡：完全解耦但不增加新包

### D2: 组合函数放在 protocol 包而非独立包

**选择**: `createProtocolAwareNetwork` 放在 `@rangechow/protocol` 包中

**理由**:
- 组合函数需要同时了解 protocol 具体类和 NetworkModule，放在 protocol 包中形成 `protocol → network` 的依赖方向
- 这比让 network 依赖 protocol 更合理：protocol 是"知道如何创建编解码器的人"
- 避免引入第三个包

### D3: network 包仅 re-export 接口类型

**选择**: `@rangechow/network` 只导出 `ProtocolMessage`、`ProtocolType`、`IProtocolCodec` 类型

**理由**: 使用方如果只用 NetworkModule 的 `sendMessage` / `on('message')` 等方法，只需要这些类型。具体协议类从 `@rangechow/protocol` 导入。

## Risks / Trade-offs

- **[Breaking Change]** → 使用方需要修改导入路径。影响范围有限：仅 NetDemo 前端的 App.ts 和 main.ts
- **[protocol 反向依赖 network]** → `createProtocolAwareNetwork` 需要导入 NetworkModule，形成 `protocol → network` 依赖。这是设计选择，组合函数本身就是两个模块的桥梁。如果未来有多个 transport 层实现，可考虑将组合函数移到独立包
- **[移除运行时协议切换]** → `switchProtocol` 被移除。当前项目中未使用此功能，如果未来需要可在 protocol 包中提供协议切换辅助函数
