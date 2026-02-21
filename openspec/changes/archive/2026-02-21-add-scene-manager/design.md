## Overview

在 `game-shared/packages/scene/` 下新建 `@rangechow/scene` 包，提供纯静态类 `SceneManager`，封装 Cocos Creator 的 `director.loadScene` / `director.preloadScene` API，增加防重入、场景间数据传递和淡入淡出过渡动画能力。

## Architecture

### 包结构

```
game-shared/packages/scene/
├── package.json          # ESM, peerDependencies: cc >=3.0.0
├── tsconfig.json         # ES2020 composite build
├── vitest.config.ts      # 测试配置（alias cc → mock）
├── src/
│   ├── cc.d.ts           # 最小 Cocos 类型声明
│   ├── types.ts          # SceneTransitionOptions 接口
│   ├── scene-manager.ts  # SceneManager 静态类
│   ├── index.ts          # 公共导出
│   └── __tests__/
│       ├── cc-mock.ts    # Cocos 引擎 mock
│       └── scene-manager.test.ts  # 17 个单元测试
```

### SceneManager API

```typescript
class SceneManager {
  static get currentScene(): string;
  static get isSwitching(): boolean;
  static init(currentScene?: string): void;
  static loadScene(name: string, data?: Record<string, unknown> | null, options?: SceneTransitionOptions): Promise<void>;
  static preloadScene(name: string, onProgress?: (completed: number, total: number) => void): Promise<void>;
  static getData<T extends Record<string, unknown>>(): T | null;
  static peekData<T extends Record<string, unknown>>(): T | null;
}
```

### 过渡动画机制

1. **fadeOut**: 在旧场景 Canvas 上创建全屏遮罩（UITransform + Widget(ALWAYS) + Sprite + UIOpacity + BlockInputEvents），tween UIOpacity 0→255
2. **loadScene**: 销毁遮罩，引擎加载新场景
3. **fadeIn**: 在新场景 Canvas 上创建同样遮罩，tween UIOpacity 255→0，完成后销毁

### 关键设计决策

- **纯静态类**：不依赖 Cocos Component 生命周期，与 GameManager 风格一致
- **防重入锁**：`_switching` 标志在 `finally` 中重置，保证异常路径也能恢复
- **数据延迟赋值**：`_sceneData` 在 `loadSceneInternal` 成功后才设置，失败不污染
- **settled 守卫**：`loadSceneInternal` 使用 `settled` 标志防止 Promise 双重 settle
- **SpriteFrame 防御**：try/catch 获取 `builtinResMgr.get('ui-sprite-splash')`，兼容不同引擎版本

## Integration

- NetDemo `App.ts`：`director.loadScene('Login')` → `SceneManager.loadScene('Login').catch(...)`
- NetDemo `LoginSceneController.ts`：登录成功使用 `SceneManager.loadScene('ClickDemo', null, { fade: true })`
- 构建配置：game-shared build 链追加 `@rangechow/scene`，NetDemo tsconfig paths 添加映射
