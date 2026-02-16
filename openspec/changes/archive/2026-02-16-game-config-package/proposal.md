## Why

游戏配置文件（策划数值表）存放在 `workspace/config/` 目录，以 proto（schema）+ yaml（数据值）形式管理。前端和后端都需要使用这些配置数据，但目前缺少统一的加载和类型安全的访问机制。

需要在 `game-shared` 中新增 `@rangechow/game-config` 包，提供：
1. 可配置的 config 源目录，自动同步 proto + yaml 到包内
2. 从 proto 自动生成 TypeScript 类型定义
3. 运行时直接读取 yaml 数据，支持按 id 索引和有序遍历
4. 启动时预加载所有配置到缓存，避免运行中首次访问延迟
5. 支持 Worker 多线程预加载，为大数据量场景预留

## What Changes

- 新增 `game-shared/packages/game-config` 包
- 新增 `sync-config.ts` 脚本：正向同步（config → data/）和反向同步（data/ → config）
- 新增 `gen-types.ts` 脚本：从 proto 自动生成 TS 接口 + ConfigTableMap 类型 + 配置注册函数
- 新增 `config-loader.ts`：核心加载器，支持缓存、预加载（同步/Worker 多线程）
- 更新 `game-shared/package.json`：新增 `build:config`、`sync:config`、`sync:config:back` 脚本

## Capabilities

### New Capabilities
- `game-config-loader`: 配置加载器，提供 loadConfig、preloadConfigs、reloadAll
- `game-config-codegen`: 从 proto 自动生成 TS 类型和配置注册代码
- `game-config-sync`: config 源目录与包内 data/ 的双向同步

## Impact

- 前后端共用同一套类型安全的配置访问 API
- 新增配置表只需添加 proto + yaml，执行 build 即可自动生成加载函数
- 编辑器可直接修改 yaml，通过 sync:back 拷回源目录提交到仓库
