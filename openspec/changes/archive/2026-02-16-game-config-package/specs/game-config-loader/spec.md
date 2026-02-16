### Requirement: ConfigTableMap 接口

`ConfigTableMap<T>` SHALL 提供以下成员：

| 成员 | 类型 | 说明 |
|------|------|------|
| `sheetName` | `readonly string` | 配置表名 |
| `size` | `readonly number` | 条目总数 |
| `get(id)` | `(id: number \| string) => T \| undefined` | 按 id 索引，O(1) 查找 |
| `forEach(cb)` | `(cb: (entry: T, index: number) => void) => void` | 按 yaml 原始顺序遍历 |
| `entries()` | `() => T[]` | 返回按 yaml 顺序排列的数组副本 |
| `[Symbol.iterator]` | `() => Iterator<T>` | 支持 for...of 迭代 |

### Requirement: loadConfig 函数

`loadConfig<T>(configName: string): ConfigTableMap<T>`

- SHALL 从 `data/{configName}.yaml` 读取配置文件
- SHALL 使用 yaml 库解析文件内容
- SHALL 调用 buildTableMap 构建 ConfigTableMap
- SHALL 将结果写入缓存，后续调用直接返回缓存
- SHALL 在配置文件不存在时抛出明确的错误信息

### Requirement: preloadConfigs 函数

`preloadConfigs(configNames: readonly string[], useWorker?: boolean): Promise<void>`

- SHALL 在 useWorker=false 时同步依次加载所有配置
- SHALL 在 useWorker=true 时使用 worker_threads 多线程并行加载
- Worker 模式 SHALL 等待所有 Worker 线程退出（通过 `on('exit')` 事件）
- Worker 模式 SHALL 校验所有请求的配置都已加载到缓存
- Worker 模式 SHALL 对缺失配置在主线程兜底加载
- SHALL 在非 Node.js 环境下自动回退到同步加载

### Requirement: preloadAll 函数（自动生成）

`preloadAll(useWorker?: boolean): Promise<void>`

- SHALL 由 gen-types.ts 自动生成
- SHALL 调用 preloadConfigs(ALL_CONFIG_NAMES, useWorker)
- ALL_CONFIG_NAMES SHALL 包含所有 proto+yaml 配对的配置路径
