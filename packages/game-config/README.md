# @rangechow/game-config

游戏配置表管理包。从 `config/` 源目录中的 proto（schema）+ yaml（数据）自动生成 TypeScript 类型定义和类型安全的加载函数，供前后端共享使用。

## 特性

- **类型安全**：从 proto 自动生成 TS interface，使用时有完整的类型提示
- **零胶水代码**：新增配置表只需添加 proto + yaml，`pnpm build` 自动生成加载函数
- **ConfigTableMap**：支持按 `id` 索引（O(1)）和按 yaml 原始顺序遍历
- **启动预加载**：`preloadAll()` 一次性加载所有配置到缓存，运行时零延迟
- **Worker 多线程**：大数据量时可开启多线程并行解析，充分利用多核 CPU
- **双向同步**：编辑器直接修改 yaml 后可拷回源目录提交到仓库
- **ESM + CJS 双模式**：兼容各种模块环境

## 目录结构

```
game-config/
├── config.yaml             # 配置源目录路径（可修改）
├── package.json
├── tsconfig.json
├── tsconfig.cjs.json
├── scripts/
│   ├── sync-config.ts      # 同步脚本（正向 + 反向）
│   └── gen-types.ts        # 从 proto 生成 TS 类型 + 加载函数
├── src/
│   ├── index.ts            # 包入口
│   ├── config-loader.ts    # 核心加载器（缓存 / 预加载 / Worker）
│   └── generated/          # ⚙️ 自动生成（勿手动修改）
│       ├── types.ts        # ConfigTableMap<T> + 各配置 interface
│       ├── configs.ts      # useXxxConf() 加载函数 + preloadAll()
│       └── index.ts        # 统一导出
├── data/                   # ⚙️ 同步生成（源自 config 目录）
│   └── random/
│       ├── value_conf.proto
│       └── value_conf.yaml
└── dist/                   # ⚙️ 构建产物
```

> `data/`、`src/generated/`、`dist/` 均为自动生成，已在 `.gitignore` 中忽略。

## 构建命令

```bash
# 完整构建（sync → gen-types → tsc）
pnpm build

# 单独同步：从 config 源目录拷贝 proto + yaml 到 data/
pnpm sync

# 反向同步：将 data/ 中修改过的 yaml 拷回 config 源目录（用于提交到仓库）
pnpm sync:back

# 在 game-shared 根目录也可以执行
pnpm build:config
pnpm sync:config
pnpm sync:config:back
```

## 配置源目录

在 `config.yaml` 中配置源目录路径：

```yaml
# 相对于本包根目录的路径
sourceDir: "../../../workspace/config"
```

源目录结构示例：

```
config/
└── random/
    ├── value_conf.proto    # 配置 schema（从 Excel 自动生成）
    └── value_conf.yaml     # 配置数据
```

Proto 文件示例（`value_conf.proto`）：

```protobuf
syntax = "proto3";
package dataconfig;

message ValueConfig {
  uint32 id = 1;
  optional string name = 2;
  optional int32 level = 3;
  optional string description = 4;
}
```

YAML 文件示例（`value_conf.yaml`）：

```yaml
sheet_name: VALUE_CONF
data:
  - id: 1001
    name: "基础攻击力"
    level: 1
    description: "角色的基础攻击力数值"
  - id: 1002
    name: "基础防御力"
    level: 1
    description: "角色的基础防御力数值"
```

## 使用方式

### 1. 启动时预加载（推荐）

在服务或游戏启动时一次性加载所有配置到缓存，避免运行时首次访问延迟：

```typescript
import { preloadAll } from '@rangechow/game-config';

// 同步模式（推荐，当前数据量级足够）
await preloadAll();

// Worker 多线程模式（大数据量时使用）
await preloadAll(true);
```

> `await preloadAll()` 返回时，所有配置已加载到内存缓存中。后续调用 `useXxxConf()` 直接命中缓存，零延迟。

### 2. 使用配置

```typescript
import { useRandomValueConf } from '@rangechow/game-config';

const conf = useRandomValueConf();

// 按 id 查找单条配置（O(1)）
const item = conf.get(1001);
// item: ValueConfig | undefined

// 按 yaml 原始顺序遍历
conf.forEach((row, index) => {
  console.log(index, row.id, row.name);
});

// for...of 遍历（保持 yaml 顺序）
for (const row of conf) {
  console.log(row.id, row.level);
}

// 获取有序数组副本
const all = conf.entries();  // ValueConfig[]

// 基础信息
conf.sheetName;  // "VALUE_CONF"
conf.size;       // 条目总数
```

### 3. 只导入类型

```typescript
import type { ValueConfig, ConfigTableMap } from '@rangechow/game-config';
```

## API 参考

### `ConfigTableMap<T>`

配置表映射接口，支持按 id 索引和按原始顺序遍历。

| 属性/方法 | 类型 | 说明 |
|-----------|------|------|
| `sheetName` | `string` | 配置表名（如 `"VALUE_CONF"`） |
| `size` | `number` | 条目总数 |
| `get(id)` | `(id: number \| string) => T \| undefined` | 按 id 索引，O(1) 查找 |
| `forEach(cb)` | `(cb: (entry: T, index: number) => void) => void` | 按 yaml 顺序遍历 |
| `entries()` | `() => T[]` | 返回按 yaml 顺序排列的数组副本 |
| `[Symbol.iterator]` | `Iterator<T>` | 支持 `for...of` 迭代 |

### `preloadAll(useWorker?)`

预加载所有配置表到缓存。

```typescript
async function preloadAll(useWorker?: boolean): Promise<void>
```

- `useWorker = false`：同步模式，依次读取并解析所有 yaml 文件
- `useWorker = true`：Worker 多线程模式，并行读取 + 解析，主线程构建 TableMap

### `useXxxConf()`

自动生成的类型安全加载函数，每个 proto + yaml 配对生成一个。例如：

- `config/random/value_conf.proto` → `useRandomValueConf(): ConfigTableMap<ValueConfig>`

### `loadConfig<T>(configName)`

底层加载函数，带缓存。通常不需要直接使用，优先用自动生成的 `useXxxConf()`。

```typescript
function loadConfig<T>(configName: string): ConfigTableMap<T>
```

### `reloadAll()`

清除所有缓存，下次调用 `loadConfig` / `useXxxConf()` 时会重新读取文件。

```typescript
function reloadAll(): void
```

## 新增配置表

1. 在 `config/` 源目录下创建新的子目录，放入 `.proto` 和 `.yaml` 文件：

   ```
   config/
   └── battle/
       ├── skill_conf.proto    # 定义 message SkillConfig { ... }
       └── skill_conf.yaml     # sheet_name + data 数组
   ```

2. 执行构建：

   ```bash
   pnpm build
   ```

3. 自动生成的内容：
   - `src/generated/types.ts` 中新增 `SkillConfig` interface
   - `src/generated/configs.ts` 中新增 `useBattleSkillConf()` 函数
   - `ALL_CONFIG_NAMES` 自动包含新配置路径
   - `preloadAll()` 自动覆盖新配置

4. 在前后端代码中直接使用：

   ```typescript
   import { useBattleSkillConf } from '@rangechow/game-config';
   const skills = useBattleSkillConf();
   const fireball = skills.get(2001);
   ```

> **无需手动编写任何胶水代码。**

## 编辑配置数据

1. 直接在 `data/` 目录中编辑 yaml 文件（编辑器支持）
2. 将修改同步回源目录：
   ```bash
   pnpm sync:back
   ```
3. 在源目录中提交到 Git 仓库

## 预加载架构

```
服务启动
  │
  ├─ await preloadAll()          ← 同步模式：依次读取 yaml → 解析 → buildTableMap → 缓存
  │   或
  ├─ await preloadAll(true)      ← Worker 模式：分配到 N 个线程并行读取+解析
  │   │                            主线程接收已解析数据 → buildTableMap → 缓存
  │   │                            校验完整性 → 兜底加载遗漏配置
  │   ▼
  │  缓存就绪 ✅
  │
  ▼
useXxxConf() → 直接命中缓存 O(1)
```
