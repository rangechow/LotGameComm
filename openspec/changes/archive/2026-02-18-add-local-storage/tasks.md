## 1. 包脚手架搭建

- [x] 1.1 创建 `packages/storage/` 目录结构：src/、src/adapters/、package.json、tsconfig.json、tsconfig.cjs.json
- [x] 1.2 配置 package.json（@rangechow/storage，ESM + CJS conditional exports，遵循 game-events 模式）
- [x] 1.3 配置 tsconfig.json（ES2020 target，ESM output，composite）和 tsconfig.cjs.json（CommonJS output → dist/cjs/）
- [x] 1.4 在根 package.json 的 build 脚本中添加 `@rangechow/storage` 构建步骤（在 ui-framework 之前，因为无依赖可放在任意位置）
- [x] 1.5 添加 `build:storage` 快捷脚本到根 package.json

## 2. 类型定义

- [x] 2.1 创建 `src/types.ts`：定义 IStorageAdapter 接口（getItem、setItem、removeItem、clear、keys、getStorageInfo?）
- [x] 2.2 定义 StorageEntry<T> 接口（v、ver?、exp?、ts、sz?）
- [x] 2.3 定义 StorageManagerConfig 接口（namespace、adapter?、errorPolicy?、quota?）
- [x] 2.4 定义 QuotaConfig 接口（maxSize、highWaterMark、evictionPolicy）
- [x] 2.5 定义 QuotaStatus 接口（enabled、currentSize、maxSize、usage）
- [x] 2.6 定义 MigrationDef 接口（fromVersion、toVersion、migrate）和 ErrorPolicy 类型

## 3. 存储适配器实现

- [x] 3.1 实现 `src/adapters/web-adapter.ts`：WebAdapter 委托 localStorage，实现 IStorageAdapter 全部必选方法
- [x] 3.2 实现 `src/adapters/wx-adapter.ts`：WxAdapter 委托 wx.*Sync API，实现 IStorageAdapter 含 getStorageInfo
- [x] 3.3 实现 `src/adapters/memory-adapter.ts`：MemoryAdapter 基于 Map<string, string>，实现 IStorageAdapter 全部必选方法
- [x] 3.4 实现 `src/adapters/index.ts`：导出三个 adapter + createDefaultAdapter() 工厂函数（wx → localStorage → Memory 降级链）

## 4. 版本迁移模块

- [x] 4.1 实现 `src/versioning.ts`：VersioningManager 类，维护 Map<string, MigrationDef[]> 迁移注册表
- [x] 4.2 实现 registerMigration() 方法，校验 toVersion === fromVersion + 1
- [x] 4.3 实现 getTargetVersion(key) 方法，返回指定 key 的最高目标版本号
- [x] 4.4 实现 migrate(key, data, currentVersion) 方法，执行链式迁移并返回迁移结果，失败返回 null

## 5. 容量管理模块

- [x] 5.1 实现 `src/quota.ts`：QuotaManager 类，维护已用空间总量和 QuotaConfig
- [x] 5.2 实现 estimateSize(entry) 方法：JSON.stringify(entry).length * 2
- [x] 5.3 实现 trackAdd(size) / trackRemove(size) / getCurrentSize() 方法
- [x] 5.4 实现 shouldEvict(newEntrySize) 方法：判断是否超过高水位线
- [x] 5.5 实现 evict(adapter, namespace, excludeKey) 方法：按 evictionPolicy（lru / ttl-first）执行淘汰逻辑
- [x] 5.6 实现 getQuotaStatus() 方法：返回 QuotaStatus

## 6. StorageManager 核心实现

- [x] 6.1 实现 `src/storage-manager.ts`：StorageManager 类构造函数，接受 StorageManagerConfig，初始化 adapter/namespace/errorPolicy/VersioningManager/QuotaManager
- [x] 6.2 实现 set<T>(key, value, options?) 方法：序列化 StorageEntry、TTL 设置、版本号写入、容量检查与淘汰、错误处理策略
- [x] 6.3 实现 get<T>(key) 方法：反序列化、TTL 懒清理、版本迁移自动执行、损坏数据返回 null
- [x] 6.4 实现 remove(key) / has(key) / keys() 方法：命名空间前缀处理、过期检查
- [x] 6.5 实现 clear() 方法：仅清除当前命名空间下的 key
- [x] 6.6 实现 setMany / getMany / removeMany 批量操作，setMany 含回滚逻辑
- [x] 6.7 实现 cleanup() 方法：遍历命名空间下所有 key 清理过期条目
- [x] 6.8 实现 registerMigration() 方法：委托给 VersioningManager
- [x] 6.9 实现 getQuotaStatus() 方法：委托给 QuotaManager
- [x] 6.10 实现错误处理包装逻辑：throw / silent / fallback 三种策略

## 7. 公共导出

- [x] 7.1 创建 `src/index.ts`：导出 StorageManager、IStorageAdapter、所有适配器类、createDefaultAdapter、类型定义

## 8. 构建验证

- [x] 8.1 执行 `pnpm --filter @rangechow/storage build`，确认 ESM + CJS 双输出无报错
- [x] 8.2 确认 dist/index.js（ESM）和 dist/cjs/index.js（CJS）正确生成
- [x] 8.3 确认类型声明文件 dist/index.d.ts 正确生成

## 9. 单元测试

- [x] 9.1 添加 vitest 开发依赖，配置测试脚本
- [x] 9.2 编写 MemoryAdapter 单元测试：覆盖 IStorageAdapter 接口所有方法
- [x] 9.3 编写 StorageManager 基础测试：命名空间隔离、JSON 序列化/反序列化、get/set/remove/has/clear/keys
- [x] 9.4 编写 TTL 测试：过期数据返回 null、cleanup 清理过期条目
- [x] 9.5 编写批量操作测试：setMany 成功写入、setMany 回滚、getMany、removeMany
- [x] 9.6 编写错误处理测试：throw/silent/fallback 三种策略
- [x] 9.7 编写版本迁移测试：注册校验、单次迁移、链式迁移、迁移失败降级、旧数据兼容
- [x] 9.8 编写容量管理测试：大小估算、水位线触发淘汰、LRU 淘汰顺序、TTL-first 淘汰顺序、getQuotaStatus
- [x] 9.9 编写 createDefaultAdapter 平台检测测试
