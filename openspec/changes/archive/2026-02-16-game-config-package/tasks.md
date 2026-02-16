## 1. 包基础设施

- [x] 1.1 创建 `packages/game-config/package.json`（ESM + CJS 双模式，@rangechow/game-config）
- [x] 1.2 创建 `tsconfig.json` 和 `tsconfig.cjs.json`
- [x] 1.3 创建 `config.yaml`（可配置的 sourceDir 路径）
- [x] 1.4 创建 `.gitignore`（忽略 dist/、data/、src/generated/）
- [x] 1.5 更新 `game-shared/package.json` 添加 build:config、sync:config 等脚本

## 2. 同步脚本

- [x] 2.1 实现 `scripts/sync-config.ts`：正向同步（config → data/）
- [x] 2.2 实现反向同步（data/ → config，只拷贝 yaml）

## 3. 代码生成

- [x] 3.1 实现 `scripts/gen-types.ts`：从 proto 生成 TS 接口（正则解析，无 protobufjs 依赖）
- [x] 3.2 生成 `ConfigTableMap<T>` 通用类型定义
- [x] 3.3 生成 `ALL_CONFIG_NAMES` 注册列表
- [x] 3.4 生成 `preloadAll()` 预加载函数
- [x] 3.5 为每个 proto+yaml 自动生成 `useXxxConf()` 类型安全加载函数

## 4. 核心加载器

- [x] 4.1 实现 `config-loader.ts`：loadConfig（读取 yaml + 构建 TableMap + 缓存）
- [x] 4.2 实现 `buildTableMap()`：按 id 索引 + 按 yaml 顺序遍历 + for...of 迭代
- [x] 4.3 实现 `preloadConfigs()` 同步预加载模式
- [x] 4.4 实现 `preloadWithWorkers()` Worker 多线程预加载模式
- [x] 4.5 Worker 等待优化：on('exit') 等待线程退出 + 校验所有配置加载完成 + 缺失兜底

## 5. 验证

- [x] 5.1 pnpm sync 同步成功
- [x] 5.2 gen-types 类型生成成功
- [x] 5.3 ESM + CJS 编译通过
- [x] 5.4 pnpm build 完整构建流程通过
