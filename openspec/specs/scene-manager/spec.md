# scene-manager

场景管理器 — 统一的场景切换、数据传递和过渡动画。

## Requirements

### SCENE-001: 场景切换
- `SceneManager.loadScene(name, data?, options?)` 封装 `director.loadScene`
- 返回 `Promise<void>`，加载成功 resolve，失败 reject
- 加载成功后 `currentScene` 更新为新场景名

### SCENE-002: 防重入
- 切换过程中 `isSwitching` 为 `true`
- 重复调用 `loadScene` 时打印 warn 并忽略
- 无论成功或失败，`isSwitching` 在 `finally` 中重置为 `false`

### SCENE-003: 场景间数据传递
- `loadScene` 的 `data` 参数在场景加载成功后存储
- `getData<T>()` 返回数据并清空（一次性消费）
- `peekData<T>()` 返回数据但不清空
- 加载失败时不设置数据，不污染旧场景

### SCENE-004: 过渡动画
- `options.fade === true` 时启用淡入淡出
- fadeOut: 在旧场景创建全屏遮罩，opacity 0→255
- fadeIn: 在新场景创建全屏遮罩，opacity 255→0，完成后销毁
- 过渡期间 BlockInputEvents 阻断用户操作
- 可配置 `fadeOutDuration`、`fadeInDuration`（默认 0.3s）和 `fadeColor`（默认黑色）

### SCENE-005: 预加载
- `SceneManager.preloadScene(name, onProgress?)` 封装 `director.preloadScene`
- 返回 `Promise<void>`，不切换场景，不影响 `currentScene`

### SCENE-006: 初始化
- `SceneManager.init(currentScene?)` 设置初始场景名
- 无参数时从 `director.getScene().name` 读取
