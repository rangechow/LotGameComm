## ADDED Requirements

### Requirement: StorageManager wraps adapter with namespace isolation

StorageManager SHALL 接受一个命名空间（namespace）字符串和一个 IStorageAdapter 实例（可选，默认通过平台自动检测创建）。所有通过 StorageManager 进行的读写操作 SHALL 自动为 key 添加 `{namespace}:` 前缀。不同命名空间的 StorageManager 实例之间的数据 SHALL 互相隔离。

#### Scenario: Keys are prefixed with namespace
- **WHEN** 使用 namespace "auth" 的 StorageManager 调用 `set("token", "abc")`
- **THEN** 底层 adapter 中存储的 key SHALL 为 `"auth:token"`

#### Scenario: Different namespaces are isolated
- **WHEN** namespace "auth" 写入 key "token"，namespace "game" 写入 key "token"
- **THEN** 两个 StorageManager 实例各自读取 "token" SHALL 返回各自写入的值，互不影响

#### Scenario: Namespace keys listing only returns own keys
- **WHEN** namespace "auth" 写入了 "token" 和 "userId"，namespace "game" 写入了 "level"
- **THEN** namespace "auth" 的 `keys()` SHALL 仅返回 `["token", "userId"]`（不含前缀）

### Requirement: StorageManager serializes values as JSON with metadata

StorageManager 的 `set()` 方法 SHALL 将业务值包装为 StorageEntry 结构后通过 `JSON.stringify` 序列化存储。StorageEntry SHALL 包含以下字段：
- `v`: 业务值
- `ts`: 写入时间戳（毫秒）
- `exp`: 过期时间戳（毫秒），仅在指定 TTL 时设置
- `ver`: 数据版本号，仅在启用版本管理时设置
- `sz`: 序列化后估算字节大小，仅在启用容量管理时设置

StorageManager 的 `get<T>()` 方法 SHALL 反序列化 StorageEntry 并返回 `v` 字段的值，类型为 `T`。

#### Scenario: Set and get with type safety
- **WHEN** 调用 `set<{name: string}>("user", {name: "test"})` 后调用 `get<{name: string}>("user")`
- **THEN** SHALL 返回 `{name: "test"}`，类型为 `{name: string} | null`

#### Scenario: Get returns null for non-existent key
- **WHEN** 调用 `get("nonexistent")`
- **THEN** SHALL 返回 `null`

#### Scenario: Get returns null for corrupted data
- **WHEN** 底层 adapter 中存储了非法 JSON 字符串
- **THEN** `get()` SHALL 返回 `null` 而非抛出异常

### Requirement: StorageManager supports TTL expiration

`set()` 方法 SHALL 接受可选的 `ttl` 参数（毫秒）。若指定 TTL，StorageEntry 的 `exp` 字段 SHALL 设置为 `Date.now() + ttl`。`get()` 方法 SHALL 在读取时检查 `exp` 字段，若当前时间 > `exp`，SHALL 删除该条目并返回 `null`（懒清理）。

StorageManager SHALL 提供 `cleanup()` 方法，遍历当前命名空间下所有 key，删除所有已过期的条目（主动扫描）。

#### Scenario: Data within TTL is accessible
- **WHEN** 调用 `set("key", "value", { ttl: 60000 })` 后立即调用 `get("key")`
- **THEN** SHALL 返回 `"value"`

#### Scenario: Expired data returns null and is deleted
- **WHEN** 调用 `set("key", "value", { ttl: 100 })`，等待超过 100ms 后调用 `get("key")`
- **THEN** SHALL 返回 `null`
- **THEN** 底层 adapter 中该 key SHALL 已被删除

#### Scenario: Cleanup removes all expired entries
- **WHEN** 命名空间下有 3 个 key，其中 2 个已过期，调用 `cleanup()`
- **THEN** 已过期的 2 个 key SHALL 被删除，未过期的 1 个 key SHALL 保留

### Requirement: StorageManager supports batch operations

StorageManager SHALL 提供以下批量操作方法：
- `setMany(entries: Array<{ key: string; value: any; ttl?: number }>): void` — 批量写入
- `getMany<T>(keys: string[]): Map<string, T | null>` — 批量读取
- `removeMany(keys: string[]): void` — 批量删除

`setMany` SHALL 实现全有全无语义：先全部序列化，再逐条写入。若任一条目写入失败，SHALL 回滚所有已写入的条目（恢复旧值或删除新增 key）。

`getMany` 和 `removeMany` SHALL 逐条执行，无需事务语义。

#### Scenario: setMany writes all entries atomically
- **WHEN** 调用 `setMany([{key: "a", value: 1}, {key: "b", value: 2}])`
- **THEN** `get("a")` SHALL 返回 `1`，`get("b")` SHALL 返回 `2`

#### Scenario: setMany rolls back on partial failure
- **WHEN** 调用 `setMany` 写入 3 个条目，第 2 个写入时 adapter 抛异常
- **THEN** 第 1 个条目 SHALL 被回滚（恢复为写入前的值或被删除）
- **THEN** 第 3 个条目 SHALL 未写入

#### Scenario: getMany returns map of results
- **WHEN** 已存储 key "a" 和 "b"，调用 `getMany(["a", "b", "c"])`
- **THEN** SHALL 返回 Map，其中 "a" 和 "b" 对应其值，"c" 对应 `null`

#### Scenario: removeMany deletes multiple keys
- **WHEN** 已存储 key "a"、"b"、"c"，调用 `removeMany(["a", "c"])`
- **THEN** `get("a")` 和 `get("c")` SHALL 返回 `null`，`get("b")` SHALL 返回其值

### Requirement: StorageManager supports configurable error handling

StorageManager SHALL 接受 `errorPolicy` 配置，支持以下策略：
- `"throw"`（默认）：写入失败时直接抛出异常
- `"silent"`：写入失败时静默忽略，`set()` 返回 `false`
- `"fallback"`：写入失败时自动切换到 MemoryAdapter 并重试写入

错误处理 SHALL 应用于所有写入操作（set、setMany、remove、removeMany、clear）。

#### Scenario: Throw policy propagates error
- **WHEN** errorPolicy 为 "throw"，adapter 的 setItem 抛出 QuotaExceededError
- **THEN** `set()` SHALL 抛出该异常

#### Scenario: Silent policy suppresses error
- **WHEN** errorPolicy 为 "silent"，adapter 的 setItem 抛出异常
- **THEN** `set()` SHALL 返回 `false` 且不抛异常

#### Scenario: Fallback policy switches to MemoryAdapter
- **WHEN** errorPolicy 为 "fallback"，adapter 的 setItem 抛出异常
- **THEN** StorageManager SHALL 自动切换内部 adapter 为 MemoryAdapter
- **THEN** 写入操作 SHALL 在 MemoryAdapter 上重试并成功

### Requirement: StorageManager provides remove and clear operations

StorageManager SHALL 提供：
- `remove(key: string): void` — 删除指定 key（自动加命名空间前缀）
- `clear(): void` — 清除当前命名空间下所有 key（仅删除带当前命名空间前缀的 key，不影响其他命名空间）
- `has(key: string): boolean` — 检查 key 是否存在且未过期

#### Scenario: Remove deletes a single key
- **WHEN** 已存储 key "token"，调用 `remove("token")`
- **THEN** `get("token")` SHALL 返回 `null`

#### Scenario: Clear only removes keys in current namespace
- **WHEN** namespace "auth" 有 key "token"，namespace "game" 有 key "level"，调用 namespace "auth" 的 `clear()`
- **THEN** namespace "auth" 的 `get("token")` SHALL 返回 `null`
- **THEN** namespace "game" 的 `get("level")` SHALL 仍返回其值

#### Scenario: Has returns false for expired key
- **WHEN** key "token" 已过期
- **THEN** `has("token")` SHALL 返回 `false`
