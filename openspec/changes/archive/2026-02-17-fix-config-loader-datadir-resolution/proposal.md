# Fix: game-config getDataDir() 误匹配 dist/cjs/package.json 标记文件

## 问题

easy_server 启动时报错：`游戏配置表预加载失败: [game-config] 配置文件不存在: random/value_conf.yaml`

实际文件 `data/random/value_conf.yaml` 存在于包根目录下，但加载器定位到了错误的目录。

## 根因分析

`config-loader.ts` 的 `getDataDir()` 从 `__dirname` 向上查找 `package.json` 来定位包根目录。
构建时 `tsc -p tsconfig.cjs.json` 输出到 `dist/cjs/`，并在该目录生成 `{"type":"commonjs"}` 的 `package.json` 标记文件。

当 easy_server 通过 `ts-node` (CJS 模式) 运行时，`__dirname` 是 `dist/cjs/`，`getDataDir()` 第一个就命中 `dist/cjs/package.json`，将 `dataDir` 错误解析为 `dist/cjs/data/`（不存在）。

## 修复

在 `getDataDir()` 中解析 `package.json` 内容，只有包含 `name` 字段的才认定为真正的包根 `package.json`，跳过仅含 `type` 的标记文件。
