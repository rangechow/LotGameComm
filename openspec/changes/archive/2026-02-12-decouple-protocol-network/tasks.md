## 1. Protocol 包 - 接口定义

- [x] 1.1 在 protocol/src/types.ts 中添加 IProtocolFactory 接口定义
- [x] 1.2 在 protocol/src/index.ts 中导出 IProtocolFactory 接口

## 2. Network 包 - 移除 protocol 具体类耦合

- [x] 2.1 修改 network/src/index.ts，移除 protocol 具体类的 re-export，仅保留接口类型
- [x] 2.2 修改 network/src/types/index.ts，移除 NetworkModuleConfig 中的 protocolFactory 字段
- [x] 2.3 修改 network/src/types/index.ts，移除 ConnectOptions 中的 protocol/protocolOptions 字段
- [x] 2.4 修改 network/src/application/network-module.ts，移除 protocolFactory 字段和 switchProtocol 方法
- [x] 2.5 移除 network-module.ts 中的 createNetworkModule 工厂函数
- [x] 2.6 将 network/package.json 中 @rangechow/protocol 从 dependencies 移至 peerDependencies

## 3. 前端项目 NetDemo - 迁移为手动组装

- [x] 3.1 更新 App.ts：手动组装 EventEmitter + TextProtocol + NetworkModule
- [x] 3.2 更新 main.ts：手动组装 EventEmitter + TextProtocol + NetworkModule

## 4. 后端项目 easy_server

- [x] 4.1 确认后端不使用 @rangechow/network，无需修改

## 5. 验证

- [x] 5.1 pnpm install 无循环依赖警告
- [x] 5.2 pnpm -r run build 全量编译通过
