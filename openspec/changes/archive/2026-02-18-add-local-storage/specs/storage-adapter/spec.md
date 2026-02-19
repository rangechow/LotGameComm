## ADDED Requirements

### Requirement: Adapter interface defines unified low-level storage operations

IStorageAdapter 接口 SHALL 定义以下方法：
- `getItem(key: string): string | null` — 读取指定 key 的原始字符串值
- `setItem(key: string, value: string): void` — 写入指定 key 的原始字符串值
- `removeItem(key: string): void` — 删除指定 key
- `clear(): void` — 清空所有数据
- `keys(): string[]` — 返回所有已存储的 key 列表
- `getStorageInfo?(): { currentSize: number; limitSize: number }` — 可选方法，返回当前已用空间和容量上限（字节）

所有方法 SHALL 为同步调用。

#### Scenario: Adapter implements all required methods
- **WHEN** 一个类实现 IStorageAdapter 接口
- **THEN** 该类 MUST 实现 getItem、setItem、removeItem、clear、keys 五个方法
- **THEN** getStorageInfo 为可选实现

#### Scenario: getItem returns null for missing key
- **WHEN** 调用 `getItem(key)` 且该 key 不存在
- **THEN** SHALL 返回 `null`

#### Scenario: setItem then getItem round-trip
- **WHEN** 调用 `setItem("k", "v")` 后再调用 `getItem("k")`
- **THEN** SHALL 返回 `"v"`

#### Scenario: removeItem deletes existing key
- **WHEN** 已存在 key "k"，调用 `removeItem("k")` 后再调用 `getItem("k")`
- **THEN** SHALL 返回 `null`

#### Scenario: keys returns all stored keys
- **WHEN** 存储中有 key "a"、"b"、"c"
- **THEN** `keys()` SHALL 返回包含 "a"、"b"、"c" 的数组

#### Scenario: clear removes all data
- **WHEN** 存储中有多个 key，调用 `clear()`
- **THEN** `keys()` SHALL 返回空数组

### Requirement: WebAdapter wraps browser localStorage

WebAdapter SHALL 实现 IStorageAdapter，内部委托给 `window.localStorage`。每个接口方法 SHALL 直接映射到 localStorage 的同名方法。`keys()` SHALL 遍历 localStorage 返回所有 key。WebAdapter SHALL NOT 实现 `getStorageInfo`。

#### Scenario: WebAdapter delegates to localStorage
- **WHEN** 调用 `WebAdapter.setItem("key", "value")`
- **THEN** `localStorage.getItem("key")` SHALL 返回 `"value"`

#### Scenario: WebAdapter keys enumerates localStorage
- **WHEN** localStorage 中存在 key "x"、"y"
- **THEN** `WebAdapter.keys()` SHALL 返回包含 "x"、"y" 的数组

### Requirement: WxAdapter wraps WeChat Mini Game storage API

WxAdapter SHALL 实现 IStorageAdapter，内部委托给微信小游戏的同步存储 API：
- `getItem` → `wx.getStorageSync`
- `setItem` → `wx.setStorageSync`
- `removeItem` → `wx.removeStorageSync`
- `clear` → `wx.clearStorageSync`
- `keys` → `wx.getStorageInfoSync().keys`

WxAdapter SHALL 实现 `getStorageInfo`，通过 `wx.getStorageInfoSync()` 返回 `currentSize`（已用 KB × 1024 转字节）和 `limitSize`（上限 KB × 1024 转字节）。

#### Scenario: WxAdapter delegates to wx sync API
- **WHEN** 调用 `WxAdapter.setItem("key", "value")`
- **THEN** `wx.getStorageSync("key")` SHALL 返回 `"value"`

#### Scenario: WxAdapter provides storage info
- **WHEN** 调用 `WxAdapter.getStorageInfo()`
- **THEN** SHALL 返回 `{ currentSize, limitSize }` 且值 MUST 为字节单位

#### Scenario: WxAdapter keys via getStorageInfoSync
- **WHEN** 微信存储中存在 key "a"、"b"
- **THEN** `WxAdapter.keys()` SHALL 返回包含 "a"、"b" 的数组

### Requirement: MemoryAdapter provides in-memory storage for testing

MemoryAdapter SHALL 实现 IStorageAdapter，内部使用 `Map<string, string>` 存储数据。MemoryAdapter 的数据 SHALL 仅存在于内存中，不做任何持久化。MemoryAdapter SHALL NOT 实现 `getStorageInfo`。

#### Scenario: MemoryAdapter stores and retrieves data
- **WHEN** 调用 `MemoryAdapter.setItem("k", "v")` 后调用 `MemoryAdapter.getItem("k")`
- **THEN** SHALL 返回 `"v"`

#### Scenario: MemoryAdapter clear resets all data
- **WHEN** MemoryAdapter 中有多个 key，调用 `clear()`
- **THEN** `keys()` SHALL 返回空数组

#### Scenario: MemoryAdapter data does not persist across instances
- **WHEN** 创建新的 MemoryAdapter 实例
- **THEN** 新实例的 `keys()` SHALL 返回空数组，不包含其他实例的数据

### Requirement: Platform auto-detection selects appropriate adapter

`createDefaultAdapter()` 工厂函数 SHALL 按以下优先级检测运行环境并返回对应适配器：
1. 若 `typeof wx !== 'undefined'` 且 `typeof wx.setStorageSync === 'function'` → 返回 WxAdapter
2. 若 `typeof localStorage !== 'undefined'` → 返回 WebAdapter
3. 以上均不满足 → 返回 MemoryAdapter（降级）

用户 SHALL 可以跳过自动检测，手动传入自定义 IStorageAdapter 实例。

#### Scenario: Auto-detect WeChat environment
- **WHEN** 运行环境存在全局 `wx` 对象且 `wx.setStorageSync` 为 function
- **THEN** `createDefaultAdapter()` SHALL 返回 WxAdapter 实例

#### Scenario: Auto-detect Web environment
- **WHEN** 运行环境存在 `localStorage` 但不存在微信 `wx` 对象
- **THEN** `createDefaultAdapter()` SHALL 返回 WebAdapter 实例

#### Scenario: Fallback to MemoryAdapter
- **WHEN** 运行环境既无 `wx` 也无 `localStorage`
- **THEN** `createDefaultAdapter()` SHALL 返回 MemoryAdapter 实例

#### Scenario: User provides custom adapter
- **WHEN** 用户在创建 StorageManager 时传入自定义 IStorageAdapter 实例
- **THEN** SHALL 使用该自定义 adapter，不执行平台自动检测
