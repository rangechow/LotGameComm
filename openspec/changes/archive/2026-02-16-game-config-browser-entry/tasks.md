## 1. game-config 浏览器入口

- [x] 1.1 提取 `buildTableMap` 为独立模块 `src/table-map.ts`（纯函数，无 Node.js 依赖）
- [x] 1.2 修改 `config-loader.ts` 从 `table-map.ts` 导入 `buildTableMap`
- [x] 1.3 创建 `src/browser.ts` 浏览器入口文件
- [x] 1.4 更新 `src/index.ts` 导出 `buildTableMap`
- [x] 1.5 更新 `package.json` exports 添加 `./browser` 入口

## 2. 代码生成扩展

- [x] 2.1 gen-types.ts 新增生成 `data-bundle.ts`（yaml 数据 JSON 内联）
- [x] 2.2 gen-types.ts 新增生成 `browser-configs.ts`（浏览器端 preloadAll + useXxxConf）
- [x] 2.3 gen-types.ts main 改为 async 函数（支持 await import yaml）

## 3. 验证

- [x] 3.1 sync + gen-types 成功生成所有文件
- [x] 3.2 ESM + CJS 编译全部通过
