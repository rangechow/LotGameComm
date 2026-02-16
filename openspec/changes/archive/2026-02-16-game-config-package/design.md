## Context

游戏需要前后端共享的数值配置系统。配置源文件以 proto（schema）+ yaml（数据值）形式存放在 `workspace/config/` 目录，由策划通过 Excel 导出。

game-shared 已有 monorepo 模式（pnpm workspace + 多个 @rangechow/* 包），新增 game-config 包与现有模式一致。

## Goals / Non-Goals

**Goals:**
- 提供类型安全的配置访问 API（`useXxxConf()` 返回 `ConfigTableMap<T>`）
- 支持按 id 索引（O(1)）和按 yaml 顺序遍历
- 启动时预加载所有配置到缓存，运行时零延迟
- 支持 Worker 多线程预加载（大数据量时使用）
- 可配置 config 源目录路径
- 编辑器可直接修改 yaml，通过 sync:back 拷回提交

**Non-Goals:**
- 不支持运行时热更新配置（需重启）
- 不处理 Excel → proto/yaml 的导出流程（由外部工具负责）

## Decisions

### Decision 1: 数据格式选择 YAML 而非 JSON

**选择**：运行时直接读取 yaml 文件，不转换为 JSON 或 TS 常量。

**理由**：yaml 可读性好，编辑器可直接修改，支持注释；策划工具链已生成 yaml 格式。

### Decision 2: ConfigTableMap 接口设计

**选择**：返回封装的 `ConfigTableMap<T>` 对象，内含 `get(id)`、`forEach`、`entries()`、`[Symbol.iterator]`。

**理由**：比直接返回数组更灵活——支持按 id 快速查找（O(1) Map 索引）和按原始顺序遍历。

### Decision 3: 预加载机制

**选择**：提供 `preloadAll()` 函数，支持同步模式和 Worker 多线程模式。

**理由**：
- 同步模式：简单可靠，当前数据量级足够
- Worker 模式：并行读取 + 解析 yaml，Worker 返回已解析数据，主线程只做 buildTableMap
- Worker 模式通过 `on('exit')` 等待线程退出，校验所有配置加载完成，缺失兜底加载

### Decision 4: 代码生成策略

**选择**：`gen-types.ts` 通过正则解析 proto 文件，不依赖 protobufjs 运行时。

**理由**：配置表的 proto 结构简单（单层 message），正则解析足够；避免引入重量级运行时依赖。

## Risks / Trade-offs

- proto 正则解析器只支持简单的 message 定义，不支持嵌套 message、enum、oneof 等复杂 proto 特性
- yaml 运行时解析有 CPU 开销，但通过预加载 + 缓存机制可完全规避
