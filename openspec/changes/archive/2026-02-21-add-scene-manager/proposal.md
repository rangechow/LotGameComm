## Why

NetDemo 项目有 2 个场景（Login、ClickDemo），所有场景切换直接裸调用 `director.loadScene()`，缺乏统一管理、数据传递和过渡动画能力。README P2 待办中明确列出"场景管理器"为待完成基础设施。

## What Changes

- 在 `game-shared/packages/scene/` 新建 `@rangechow/scene` 包，提供 `SceneManager` 静态类
- SceneManager 支持场景切换防重入、场景间数据传递（一次性消费/非消费 peek）、可选淡入淡出过渡动画
- 支持 `preloadScene` 预加载场景资源
- NetDemo 中 `App.ts` 和 `LoginSceneController.ts` 的 `director.loadScene()` 调用替换为 `SceneManager.loadScene()`
- 登录成功跳转使用 `{ fade: true }` 过渡动画

## Capabilities

### New Capabilities
- `scene-manager`: 场景切换管理、场景间数据传递、预加载、淡入淡出过渡动画

### Modified Capabilities
<!-- 无现有 spec 需要修改 -->

## Impact

- **新增包**: `@rangechow/scene`（game-shared）
- **修改文件**: `App.ts`、`LoginSceneController.ts`（NetDemo）
- **构建配置**: game-shared `build` 脚本链追加 scene 包，NetDemo `package.json` 和 `tsconfig.json` 添加依赖映射
- **依赖**: peerDependency `cc >=3.0.0`，无其他 @rangechow 包依赖
