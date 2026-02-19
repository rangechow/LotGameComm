## ADDED Requirements

### Requirement: Quota configuration defines capacity limits

StorageManager SHALL 接受可选的 QuotaConfig 配置：
- `maxSize: number` — 容量上限（字节），默认为 0（不限制）
- `highWaterMark: number` — 高水位线比例（0-1），默认 0.9。当已用空间达到 `maxSize * highWaterMark` 时触发淘汰
- `evictionPolicy: 'lru' | 'ttl-first'` — 淘汰策略，默认 `'lru'`

当 `maxSize` 为 0 时，SHALL 禁用容量管理，不跟踪大小、不触发淘汰。

#### Scenario: Quota disabled by default
- **WHEN** 创建 StorageManager 未传入 QuotaConfig
- **THEN** 容量管理 SHALL 处于禁用状态，set 操作不检查容量

#### Scenario: Quota enabled with custom config
- **WHEN** 创建 StorageManager 传入 `{ maxSize: 1048576, highWaterMark: 0.8, evictionPolicy: 'ttl-first' }`
- **THEN** 容量上限 SHALL 为 1MB，高水位线 SHALL 为 80%，淘汰策略 SHALL 为 ttl-first

### Requirement: Size tracking estimates storage usage

当容量管理启用时，`set()` 方法 SHALL 在 StorageEntry 的 `sz` 字段记录该条目序列化后的估算字节大小。大小估算 SHALL 通过 `JSON.stringify(entry).length * 2` 计算（UTF-16 编码）。

StorageManager SHALL 维护当前命名空间的已用空间总量（各条目 `sz` 之和）。

若 adapter 实现了 `getStorageInfo()`，SHALL 可在初始化时使用其返回值校准已用空间。

#### Scenario: Size is estimated on write
- **WHEN** 调用 `set("key", {data: "value"})` 且容量管理已启用
- **THEN** StorageEntry 的 `sz` 字段 SHALL 为 `JSON.stringify(entry).length * 2` 的结果

#### Scenario: Total usage tracks cumulative size
- **WHEN** 写入条目 A（sz=100）和条目 B（sz=200）
- **THEN** 当前命名空间已用空间 SHALL 为 300 字节

#### Scenario: Remove updates usage tracking
- **WHEN** 已用空间为 300 字节，删除一个 sz=100 的条目
- **THEN** 已用空间 SHALL 更新为 200 字节

### Requirement: Eviction triggers at high water mark

当容量管理启用时，`set()` 方法在写入前 SHALL 检查：若当前已用空间 + 新条目估算大小 > `maxSize * highWaterMark`，SHALL 在写入前触发淘汰流程。淘汰 SHALL 持续删除条目直到已用空间降至 `maxSize * highWaterMark` 以下，或无更多可淘汰条目。

淘汰过程 SHALL NOT 删除当前正在写入的 key。

#### Scenario: Eviction triggered when exceeding high water mark
- **WHEN** maxSize 为 1000，highWaterMark 为 0.8，当前已用 750 字节，新条目估算 100 字节（总计 850 > 800）
- **THEN** SHALL 触发淘汰，删除条目直到已用空间 + 100 <= 800

#### Scenario: No eviction when under high water mark
- **WHEN** maxSize 为 1000，highWaterMark 为 0.9，当前已用 500 字节，新条目估算 100 字节（总计 600 < 900）
- **THEN** SHALL 直接写入，不触发淘汰

#### Scenario: Eviction skips the key being written
- **WHEN** 触发淘汰且被写入的 key 已存在于存储中
- **THEN** 淘汰过程 SHALL NOT 删除该 key

### Requirement: LRU eviction policy removes least recently used entries

当 `evictionPolicy` 为 `'lru'` 时，淘汰 SHALL 按 StorageEntry 的 `ts`（写入时间戳）从小到大排序，优先删除最早写入的条目。

#### Scenario: LRU evicts oldest entry first
- **WHEN** 存储中有条目 A（ts=1000）、B（ts=2000）、C（ts=3000），触发淘汰
- **THEN** SHALL 首先删除条目 A，若空间仍不足则继续删除条目 B

#### Scenario: LRU considers write timestamp not read
- **WHEN** 条目 A 写入时间最早但最近被读取过
- **THEN** 淘汰 SHALL 仍优先删除条目 A（基于写入时间，非访问时间）

### Requirement: TTL-first eviction policy prioritizes expiring entries

当 `evictionPolicy` 为 `'ttl-first'` 时，淘汰 SHALL 分两阶段执行：
1. **第一阶段**：删除所有已过期的条目（`exp` < 当前时间）
2. **第二阶段**：若空间仍不足，在有 TTL 的条目中按 `exp` 从小到大排序（即最快过期的优先），依次删除

若第二阶段后空间仍不足，SHALL 回退到 LRU 策略删除无 TTL 的条目。

#### Scenario: TTL-first clears expired entries first
- **WHEN** 存储中有 2 个已过期条目和 3 个未过期条目，触发淘汰
- **THEN** SHALL 首先删除 2 个已过期条目

#### Scenario: TTL-first evicts soonest-expiring after clearing expired
- **WHEN** 清理已过期条目后空间仍不足，存储中有条目 A（exp=T+100）和条目 B（exp=T+500）
- **THEN** SHALL 优先删除条目 A（更快过期）

#### Scenario: TTL-first falls back to LRU for non-TTL entries
- **WHEN** 清理所有有 TTL 的条目后空间仍不足，存储中有无 TTL 的条目 X（ts=1000）和 Y（ts=2000）
- **THEN** SHALL 按 LRU 策略优先删除条目 X

### Requirement: StorageManager exposes quota status

StorageManager SHALL 提供 `getQuotaStatus()` 方法，返回当前容量状态：
- `enabled: boolean` — 容量管理是否启用
- `currentSize: number` — 当前已用空间（字节）
- `maxSize: number` — 容量上限（字节）
- `usage: number` — 使用率（0-1），即 currentSize / maxSize

当容量管理禁用时，`currentSize` SHALL 为 0，`maxSize` SHALL 为 0，`usage` SHALL 为 0。

#### Scenario: Quota status when enabled
- **WHEN** 容量管理启用，maxSize 为 1000，当前已用 400 字节
- **THEN** `getQuotaStatus()` SHALL 返回 `{ enabled: true, currentSize: 400, maxSize: 1000, usage: 0.4 }`

#### Scenario: Quota status when disabled
- **WHEN** 容量管理未启用
- **THEN** `getQuotaStatus()` SHALL 返回 `{ enabled: false, currentSize: 0, maxSize: 0, usage: 0 }`
