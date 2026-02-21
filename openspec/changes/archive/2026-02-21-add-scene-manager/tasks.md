# Tasks

## 已完成

- [x] 创建 `game-shared/packages/scene/` 包结构（package.json, tsconfig.json, cc.d.ts）
- [x] 实现 `SceneTransitionOptions` 类型定义
- [x] 实现 `SceneManager` 静态类（loadScene, preloadScene, getData, peekData, init）
- [x] 实现淡入淡出过渡动画（createOverlay, fadeOut, fadeIn）
- [x] 更新 game-shared `package.json` build 脚本
- [x] 更新 NetDemo `package.json` 添加 `@rangechow/scene` 依赖
- [x] 更新 NetDemo `tsconfig.json` 添加路径映射
- [x] 重构 `App.ts` 使用 SceneManager 替换 director.loadScene
- [x] 重构 `LoginSceneController.ts` 使用 SceneManager 替换 director.loadScene
- [x] 运行 pnpm install 创建 node_modules 符号链接
- [x] 修复 S1: fadeOut overlay 显式销毁
- [x] 修复 S2: Sprite 设置 builtin SpriteFrame
- [x] 修复 S3: loadScene Promise 添加 .catch() 错误处理
- [x] 修复 M1: _sceneData 延迟到 loadScene 成功后赋值
- [x] 修复 M2: 新增 init() 方法设置初始场景名
- [x] 修复 M3: 更新 App.ts / LoginSceneController.ts 陈旧注释
- [x] 修复 M4: loadSceneInternal 添加 settled 守卫
- [x] 修复 M5: 添加 17 个单元测试（vitest）
- [x] 更新 NetDemo README.md P2 场景管理器标记为完成
- [x] 构建验证通过（scene 包 + 全量 game-shared + NetDemo 类型检查）
- [x] Cocos Creator 运行时验证通过
