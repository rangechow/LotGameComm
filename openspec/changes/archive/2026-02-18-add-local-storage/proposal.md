## Why

项目中缺乏统一的本地存储封装，前端需要在 Web 和微信小游戏两种运行环境之间进行本地数据持久化（如用户偏好、登录 token、缓存数据等）。目前各处直接调用平台 API，导致平台适配逻辑散落各处，且缺少命名空间隔离、过期管理、数据版本迁移、容量控制等通用能力。需要一个公共库级别的统一存储方案。

## What Changes

- 新增 `@rangechow/storage` 包，提供跨平台本地存储统一接口
- 提供 `StorageAdapter` 抽象层，内置 Web（localStorage）、微信小游戏（wx.setStorageSync/getStorageSync）和内存（MemoryAdapter）三种适配器
- 支持 key 前缀（namespace）隔离，防止不同模块间 key 冲突
- 支持存储值的自动 JSON 序列化/反序列化，提供类型安全的泛型读写 API
- 支持 TTL（Time-To-Live）过期机制，读取时自动清理过期数据
- 支持数据版本管理，当存储结构发生变化时可注册迁移函数，自动将旧版本数据升级到新版本
- 支持存储容量管理，可设置容量上限，接近上限时触发清理策略（如 LRU 淘汰、过期优先清理）
- 支持批量操作（setMany/getMany/removeMany），减少逐条 I/O 开销并保证写入一致性
- 提供统一的错误处理策略，应对 QuotaExceededError、隐私模式异常等平台级存储故障
- 提供平台自动检测，运行时自动选择合适的存储适配器
- ESM + CJS 双输出，遵循现有包结构规范

## Capabilities

### New Capabilities

- `storage-adapter`: 存储适配器抽象层，定义统一的底层读写接口，内置 Web localStorage、微信小游戏 wx storage、内存（MemoryAdapter）三种实现，支持平台自动检测。MemoryAdapter 用于单元测试和无持久化场景
- `storage-manager`: 存储管理器，基于适配器提供高级功能：命名空间隔离、JSON 序列化/反序列化、TTL 过期管理、类型安全的泛型 get/set API、批量操作（setMany/getMany/removeMany）、统一错误处理策略（写入失败时可配置为静默降级或抛异常）
- `storage-versioning`: 数据版本管理，为存储的数据条目关联版本号，支持注册版本迁移函数（migration），读取时自动检测版本并执行链式迁移升级
- `storage-quota`: 存储容量管理，跟踪已用存储空间，支持设置容量上限和水位线阈值，超限时按策略（LRU、TTL 优先过期）自动淘汰数据

### Modified Capabilities

（无需修改现有 spec）

## Impact

- **新增代码**: `packages/storage/` 目录，包含完整的包结构（src、tsconfig、package.json）
- **依赖关系**: 无外部运行时依赖，零依赖设计
- **构建集成**: 需要在根 `package.json` 的 build 脚本中添加 `@rangechow/storage` 构建步骤
- **消费方**: NetDemo 前端项目及未来其他前端项目可通过 workspace 协议引用
- **API 表面**: 导出 StorageManager 类、StorageAdapter 接口、内置适配器工厂方法、版本迁移注册 API、容量管理配置
