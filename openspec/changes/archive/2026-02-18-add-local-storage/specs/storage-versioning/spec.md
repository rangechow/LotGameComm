## ADDED Requirements

### Requirement: Data entries support version numbers

当启用版本管理时，StorageManager 的 `set()` 方法 SHALL 在 StorageEntry 的 `ver` 字段记录当前数据版本号。版本号 SHALL 为正整数，从 1 开始。未注册任何迁移函数的 key 写入时 SHALL 不设置 `ver` 字段。

#### Scenario: Set with version writes ver field
- **WHEN** 已注册 key "settings" 的目标版本为 2，调用 `set("settings", data)`
- **THEN** StorageEntry 的 `ver` 字段 SHALL 为 `2`

#### Scenario: Set without versioning omits ver field
- **WHEN** 未注册任何迁移函数，调用 `set("cache", data)`
- **THEN** StorageEntry SHALL 不包含 `ver` 字段

### Requirement: Migration functions can be registered per key

StorageManager SHALL 提供 `registerMigration(key, migration)` 方法，用于注册指定 key 的版本迁移函数。Migration 对象 SHALL 包含：
- `fromVersion: number` — 源版本
- `toVersion: number` — 目标版本（MUST 等于 fromVersion + 1）
- `migrate: (oldData: any) => any` — 迁移转换函数

同一个 key 可注册多个迁移函数，形成迁移链（如 v1→v2、v2→v3）。注册时 SHALL 校验 toVersion === fromVersion + 1，否则抛出异常。

#### Scenario: Register single migration
- **WHEN** 调用 `registerMigration("settings", { fromVersion: 1, toVersion: 2, migrate: fn })`
- **THEN** SHALL 成功注册，无异常

#### Scenario: Register migration chain
- **WHEN** 依次注册 v1→v2 和 v2→v3 的迁移函数
- **THEN** SHALL 成功注册两个迁移函数，形成完整链

#### Scenario: Reject non-sequential migration
- **WHEN** 调用 `registerMigration("settings", { fromVersion: 1, toVersion: 3, migrate: fn })`
- **THEN** SHALL 抛出异常，因为 toVersion !== fromVersion + 1

### Requirement: Reading auto-migrates stale data

`get()` 方法读取数据时，SHALL 检查 StorageEntry 的 `ver` 字段与该 key 注册的最高目标版本。若存储版本 < 目标版本，SHALL 按版本顺序依次执行迁移链，将数据从旧版本升级到目标版本。迁移完成后 SHALL 自动将升级后的数据和新版本号写回存储。

#### Scenario: Auto-migrate from v1 to v2
- **WHEN** 存储中 "settings" 的 ver 为 1，已注册 v1→v2 迁移函数
- **THEN** `get("settings")` SHALL 执行迁移函数，返回 v2 格式的数据
- **THEN** 存储中 "settings" 的 ver SHALL 被更新为 2

#### Scenario: Chain migration from v1 to v3
- **WHEN** 存储中 "settings" 的 ver 为 1，已注册 v1→v2 和 v2→v3 迁移函数
- **THEN** `get("settings")` SHALL 依次执行 v1→v2、v2→v3 迁移
- **THEN** 返回 v3 格式的数据，存储中 ver SHALL 更新为 3

#### Scenario: No migration needed for current version
- **WHEN** 存储中 "settings" 的 ver 为 3，目标版本也为 3
- **THEN** `get("settings")` SHALL 直接返回数据，不执行任何迁移

### Requirement: Migration failure degrades gracefully

若迁移链中断（缺少中间版本的迁移函数）或迁移函数执行抛异常，`get()` SHALL 返回 `null` 而非返回损坏或部分迁移的数据。迁移失败 SHALL NOT 修改存储中的原始数据。

#### Scenario: Missing intermediate migration returns null
- **WHEN** 存储中 ver 为 1，注册了 v1→v2 和 v3→v4 但缺少 v2→v3
- **THEN** `get()` SHALL 返回 `null`
- **THEN** 存储中的原始数据 SHALL 保持不变（ver 仍为 1）

#### Scenario: Migration function throws returns null
- **WHEN** v1→v2 的 migrate 函数抛出异常
- **THEN** `get()` SHALL 返回 `null`
- **THEN** 存储中的原始数据 SHALL 保持不变

### Requirement: Data without version is treated as version 0

若读取的 StorageEntry 不包含 `ver` 字段（旧数据或非版本管理的数据），SHALL 视为版本 0。若存在从 version 0 开始的迁移链，SHALL 执行迁移。若不存在，SHALL 正常返回数据。

#### Scenario: Legacy data with registered v0 migration
- **WHEN** 存储中的 StorageEntry 无 `ver` 字段，已注册 v0→v1 迁移函数
- **THEN** `get()` SHALL 将数据视为 v0 并执行 v0→v1 迁移

#### Scenario: Legacy data without migration
- **WHEN** 存储中的 StorageEntry 无 `ver` 字段，未注册任何迁移函数
- **THEN** `get()` SHALL 正常返回 `v` 字段的值
