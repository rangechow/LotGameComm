## Why

`@rangechow/network` 包与 `@rangechow/protocol` 包存在中等偏高的耦合：network 直接 re-export protocol 的具体类（JsonProtocol、TextProtocol 等）、内部持有 ProtocolFactory 具体类、并通过 createNetworkModule 工厂函数承担了协议创建职责。这导致 protocol 的内部变更会传导到 network 的公共 API，违反了单一职责和依赖倒置原则。

## What Changes

- **BREAKING**: 移除 `@rangechow/network` 对 `@rangechow/protocol` 具体类的 re-export（MessageProtocol、JsonProtocol、TextProtocol、ProtobufProtocol、ProtocolFactory）
- **BREAKING**: 移除 `createNetworkModule` 工厂函数，NetworkModule 不再负责协议创建
- **BREAKING**: 移除 `NetworkModule.switchProtocol()` 方法
- **BREAKING**: `NetworkModuleConfig` 移除 `protocolFactory` 字段
- **BREAKING**: `ConnectOptions` 移除 `protocol` 和 `protocolOptions` 字段
- 在 `@rangechow/protocol` 的 `types.ts` 中新增 `IProtocolFactory` 接口
- 使用方通过手动组装方式创建 NetworkModule：分别从 protocol 导入具体编解码器，从 network 导入 NetworkModule 和 EventEmitter，自行组合
- `@rangechow/network` 仅导出 `NetworkModule` 类和接口类型（IProtocolCodec、ProtocolMessage、ProtocolType）
- 更新前端项目 NetDemo 的导入路径，从 `@rangechow/protocol` 导入具体协议类，从 `@rangechow/network` 导入 NetworkModule

## Capabilities

### New Capabilities
- `protocol-factory-interface`: 定义 IProtocolFactory 抽象接口，使协议工厂可替换和可测试

### Modified Capabilities
- `network-module`: NetworkModule 职责收窄为纯网络传输层，不再负责协议创建和切换

## Impact

- **game-shared/packages/protocol**: 新增 IProtocolFactory 接口、network-composer.ts 组合模块
- **game-shared/packages/network**: 移除 protocol 具体类导出、移除 createNetworkModule、移除 switchProtocol
- **NetDemo 前端**: App.ts 和 main.ts 导入从 `@rangechow/network` 迁移到 `@rangechow/protocol`
- **easy_server 后端**: 不受影响（未使用 @rangechow/network）
- **依赖方向变化**: network 对 protocol 仅保留 peerDependency（纯类型导入），无运行时依赖；protocol 不依赖 network，无循环依赖
