### Requirement: gen-types.ts 脚本

gen-types.ts SHALL：

1. 扫描 `data/` 目录下所有 `.proto` 文件
2. 通过正则解析 proto 中的 message 定义，提取字段名、类型、optional/repeated 修饰符
3. 生成 `src/generated/types.ts`：
   - 包含 `ConfigTableMap<T>` 接口定义
   - 为每个 proto message 生成对应的 TypeScript interface
4. 生成 `src/generated/configs.ts`：
   - 包含 `ALL_CONFIG_NAMES` 常量（所有配置路径列表）
   - 包含 `preloadAll()` 预加载函数
   - 为每个 proto+yaml 配对生成 `useXxxConf()` 类型安全加载函数
5. 生成 `src/generated/index.ts`：导出 types 和 configs

### Requirement: 类型映射

Proto 类型 SHALL 按以下规则映射到 TypeScript 类型：

| Proto 类型 | TypeScript 类型 |
|-----------|----------------|
| double, float, int32, int64, uint32, uint64 等 | `number` |
| bool | `boolean` |
| string | `string` |
| bytes | `Uint8Array` |
| repeated T | `T[]` |

### Requirement: 函数命名规则

生成的加载函数名 SHALL 遵循 `use{PascalCase(configPath)}` 格式，例如：
- `random/value_conf` → `useRandomValueConf()`

### Requirement: sync-config.ts 脚本

- 正向同步 SHALL 从 config.yaml 中配置的 sourceDir 拷贝 `.proto` 和 `.yaml` 文件到 `data/`
- 反向同步 SHALL 只拷贝 `.yaml` 文件回 sourceDir
- SHALL 保持子目录结构
