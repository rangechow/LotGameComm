## Context

game-shared 项目中现有 7 个公共包（game-events、auth、network、protocol 等），均遵循统一的 ESM + CJS 双输出、TypeScript 5.0、零/最少运行时依赖的包结构。当前没有任何本地存储封装，前端项目（NetDemo）也未使用 localStorage 或微信存储 API。

目标平台：
- **Web**：localStorage（同步，5-10MB 上限）
- **微信小游戏**：wx.setStorageSync/getStorageSync（同步，10MB 上限）

两个平台的存储 API 都是同步的，但接口签名不同，且微信环境额外提供了 `wx.getStorageInfoSync()` 可查询已用容量。

## Goals / Non-Goals

**Goals:**

- 提供统一的同步存储 API，屏蔽 Web/微信平台差异
- 支持命名空间隔离、TTL、JSON 序列化、批量操作、版本迁移、容量管理
- 零运行时依赖，ESM + CJS 双输出
- 高可测试性（内置 MemoryAdapter）

**Non-Goals:**

- 不支持异步存储 API（两个目标平台均为同步）
- 不内建数据加密（可通过自定义 adapter 扩展）
- 不提供跨标签页/多实例同步
- 不提供存储变更事件监听（业务层可用 game-events 自行实现）
- 不提供 IndexedDB / 大文件存储支持

## Decisions

### D1: 存储值包装结构（StorageEntry）

所有通过 StorageManager 写入的值统一包装为 `StorageEntry<T>` 结构后序列化存储：

```ts
interface StorageEntry<T> {
  v: T;           // value
  ver?: number;   // 数据版本号（versioning 用）
  exp?: number;   // 过期时间戳 ms（TTL 用）
  ts: number;     // 写入时间戳 ms（LRU/容量管理用）
  sz?: number;    // 序列化后字节大小估算（容量管理用）
}
```

**理由**：将元数据（版本、过期、时间戳）与业务值绑定在同一条目中，读取时一次性获取所有信息，避免额外的元数据 key 污染存储空间。字段名缩短以减少序列化体积。

**替代方案**：将元数据存放在独立的 `__meta__` key 中 → 需要两次 I/O，且元数据与数据可能不一致，放弃。

### D2: 适配器接口设计（最小化）

```ts
interface IStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
  keys(): string[];
  getStorageInfo?(): { currentSize: number; limitSize: number };
}
```

**理由**：接口与 Web Storage API 对齐，降低 WebAdapter 实现成本。`keys()` 方法是命名空间遍历和容量管理的基础。`getStorageInfo` 可选，仅微信适配器实现（wx.getStorageInfoSync）。

**替代方案**：使用 Map-like 接口（get/set/delete/entries）→ 与 localStorage API 不对齐，增加 WebAdapter 的适配成本，放弃。

### D3: 平台自动检测策略

```ts
function createDefaultAdapter(): IStorageAdapter {
  if (typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') {
    return new WxAdapter();
  }
  if (typeof localStorage !== 'undefined') {
    return new WebAdapter();
  }
  return new MemoryAdapter(); // 降级
}
```

**理由**：优先检测微信环境（因为微信小游戏也有 window/localStorage polyfill 但行为不完全一致），然后 Web，最后降级到内存。用户也可以手动传入自定义 adapter 跳过自动检测。

### D4: 命名空间实现方式 — key 前缀

所有 key 存储时自动添加前缀：`{namespace}:{key}`。

```
namespace = "auth"  →  auth:token, auth:userId
namespace = "game"  →  game:settings, game:level
```

**理由**：简单可靠，无额外数据结构开销。遍历某命名空间下所有 key 只需前缀匹配。

**替代方案**：每个命名空间独立创建 StorageManager 实例，内部维护 key 注册表 → 增加复杂度，且 key 注册表本身也需要持久化，放弃。

### D5: TTL 实现 — 懒清理 + 主动扫描

- **懒清理**：`get()` 时检查 `exp` 字段，过期则删除并返回 null
- **主动扫描**：提供 `cleanup()` 方法，遍历命名空间下所有 key 清理过期数据，可由业务层在合适时机调用（如游戏启动时）

**理由**：懒清理零额外开销，覆盖大部分场景。主动扫描作为可选补充，避免累积大量过期数据占用空间。不采用定时器自动扫描，因为游戏客户端中不必要的定时器会增加 CPU 唤醒。

### D6: 版本迁移 — 注册式链式迁移

```ts
manager.registerMigration<OldType, NewType>('settings', {
  fromVersion: 1,
  toVersion: 2,
  migrate: (old: OldType) => NewType
});
```

- 读取时检查存储的 `ver` 与当前注册的目标版本
- 如果存储版本 < 目标版本，依次执行迁移链（v1 → v2 → v3）
- 迁移后自动写回更新后的数据和版本号
- 未注册迁移函数时，版本不匹配则返回 null（安全降级）

**理由**：链式迁移支持跨多版本升级，注册式 API 让各业务模块独立管理自己的数据迁移逻辑。

### D7: 容量管理 — 水位线 + 淘汰策略

```ts
interface QuotaConfig {
  maxSize: number;         // 容量上限（字节），默认不限制
  highWaterMark: number;   // 高水位线比例 0-1，默认 0.9
  evictionPolicy: 'lru' | 'ttl-first'; // 淘汰策略
}
```

- **写入前检查**：`set()` 时估算新条目大小，若总量超过 `maxSize * highWaterMark`，触发淘汰
- **淘汰策略**：
  - `ttl-first`：先清理已过期 → 再按 TTL 剩余时间从少到多淘汰
  - `lru`：按 `ts`（最后写入时间戳）从旧到新淘汰
- **大小估算**：`sz` 字段在 `set()` 时通过 `JSON.stringify(entry).length * 2` 估算（UTF-16）
- **微信平台**：可结合 `getStorageInfo` 获取真实已用空间作为校准

**理由**：水位线机制避免每次写入都触发淘汰。大小估算虽不精确但足够用于保护性限制，避免引入复杂的精确计算。

### D8: 错误处理 — 可配置策略

```ts
type ErrorPolicy = 'throw' | 'silent' | 'fallback';
```

- `throw`：写入失败直接抛异常（默认，适合开发阶段）
- `silent`：写入失败静默忽略，`set()` 返回 false
- `fallback`：写入失败时自动降级到 MemoryAdapter（运行时切换）

**理由**：不同场景需要不同策略。开发阶段用 throw 便于发现问题；生产环境核心功能用 throw，缓存类数据用 silent 或 fallback。

### D9: 批量操作 — 全有全无语义

```ts
setMany(entries: Array<{ key: string; value: T; ttl?: number }>): void;
getMany<T>(keys: string[]): Map<string, T | null>;
removeMany(keys: string[]): void;
```

- `setMany` 先全部序列化，再逐条写入。如果中途失败，回滚已写入的条目（恢复旧值或删除新写入的）
- `getMany` / `removeMany` 无事务需求，逐条执行即可

**理由**：游戏登录后一次性写入多项数据是常见场景，setMany 的回滚机制保证不会出现半更新状态。

### D10: 包结构与构建

遵循现有 game-events 的双输出模式：

```
packages/storage/
├── package.json          # @rangechow/storage, ESM + CJS exports
├── tsconfig.json         # ES2020, ESM output
├── tsconfig.cjs.json     # extends base, CommonJS output → dist/cjs/
├── src/
│   ├── index.ts          # 公共导出
│   ├── types.ts          # 接口/类型定义
│   ├── adapters/
│   │   ├── web-adapter.ts
│   │   ├── wx-adapter.ts
│   │   └── memory-adapter.ts
│   ├── storage-manager.ts     # 核心管理器
│   ├── versioning.ts          # 版本迁移逻辑
│   └── quota.ts               # 容量管理逻辑
```

零运行时依赖，不依赖 game-events 或其他包。

## Risks / Trade-offs

**[R1] 大小估算不精确** → `JSON.stringify().length * 2` 是近似值，不同平台实际存储开销有差异。Mitigation：容量管理定位为保护性限制而非精确计量，水位线提供缓冲空间。微信平台可用 `getStorageInfo` 校准。

**[R2] 版本迁移链断裂** → 如果缺少中间版本的迁移函数（如注册了 v1→v2 和 v3→v4 但缺少 v2→v3），链式迁移会中断。Mitigation：`registerMigration` 时做连续性校验，不连续则 warn。读取时迁移中断返回 null 而非损坏数据。

**[R3] setMany 回滚的可靠性** → 回滚操作本身也可能失败（如存储已满）。Mitigation：回滚失败时记录 warn 日志，此场景极端罕见（存储满且旧值也写不回去）。

**[R4] 微信环境检测误判** → 某些 Web 环境可能存在全局 `wx` 变量。Mitigation：检测 `wx` 时同时验证 `wx.setStorageSync` 是否为 function。
