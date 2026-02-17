## Why

game-config 包原先只支持 Node.js 环境（依赖 fs / path / worker_threads），前端 Cocos Creator 浏览器环境无法直接使用。需要提供一个浏览器兼容入口，将配置数据内联到代码中，避免运行时读取文件系统。

## What Changes

- 从 config-loader.ts 中提取 `buildTableMap` 为独立模块 `table-map.ts`（纯函数，无 Node.js 依赖）
- 新增 `browser.ts` 浏览器入口文件（导出 types + buildTableMap + browser-configs）
- gen-types.ts 新增自动生成 `data-bundle.ts`（将 yaml 数据 JSON 内联）和 `browser-configs.ts`（浏览器端加载函数）
- package.json exports 新增 `./browser` 入口

## Capabilities

### New Capabilities
- `game-config-browser`: 浏览器端配置加载，从内联数据同步构建 ConfigTableMap

## Impact

- 前端可通过 `import from '@rangechow/game-config/browser'` 使用同一套配置 API
- 浏览器端 preloadAll() 为同步函数（从内联数据构建），零网络请求
- 后端 config-loader.ts 中的 buildTableMap 改为从 table-map.ts 导入，功能不变
