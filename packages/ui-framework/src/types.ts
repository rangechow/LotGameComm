/**
 * UI 界面类型
 */
export enum ViewType {
    /** 全屏页面，参与栈管理 */
    Page = 'page',
    /** 弹窗，叠加显示 */
    Popup = 'popup',
}

/**
 * UI 层级类型
 */
export enum UILayerType {
    Page = 'PageLayer',
    Popup = 'PopupLayer',
    Loading = 'LoadingLayer',
    Toast = 'ToastLayer',
}

/**
 * 界面注册配置
 */
export interface ViewConfig {
    /** Asset Bundle 名称 */
    bundle: string;
    /** Prefab 在 bundle 内的路径 */
    prefab: string;
    /** 界面类型 */
    type: ViewType;
}

/**
 * 弹窗参数
 */
export interface PopupOptions {
    /** 点击遮罩关闭弹窗，默认 false */
    closeOnMask?: boolean;
    /** 遮罩透明度 0-255，默认 150 */
    maskOpacity?: number;
}

/**
 * 通用确认框选项
 */
export interface ConfirmOptions {
    /** 标题 */
    title: string;
    /** 内容 */
    content?: string;
    /** 确认按钮文字，默认 "确认" */
    confirmText?: string;
    /** 取消按钮文字，默认 "取消" */
    cancelText?: string;
}

/**
 * Toast 选项
 */
export interface ToastOptions {
    /** 显示文字 */
    text: string;
    /** 持续时间(ms)，默认 2000 */
    duration?: number;
}

/**
 * Loading 选项
 */
export interface LoadingOptions {
    /** 显示文字 */
    text?: string;
    /** 超时时间(ms)，默认 15000。0 表示不超时 */
    timeout?: number;
}

/**
 * 层级提供者接口
 * 子管理器 (ToastManager/LoadingManager) 通过此接口获取层节点，不依赖具体 LayerManager 实现。
 */
export interface ILayerProvider {
    getLayer(type: UILayerType): import('cc').Node | null;
}

/**
 * Prefab 加载器接口
 * UIManager 通过此接口加载/实例化 Prefab，而非直接调用全局 assetManager。
 * 测试时可注入 mock 实现。
 */
export interface IPrefabLoader {
    /**
     * 加载并实例化指定 Prefab
     * @param bundle - Asset Bundle 名称
     * @param prefab - Prefab 在 bundle 内的路径
     * @returns 实例化后的 Node 节点
     */
    loadAndInstantiate(bundle: string, prefab: string): Promise<import('cc').Node>;

    /**
     * 释放指定 Prefab 的缓存引用
     * @param bundle - Asset Bundle 名称
     * @param prefab - Prefab 在 bundle 内的路径
     */
    release(bundle: string, prefab: string): void;
}

/**
 * UIManager 事件
 */
export interface UIManagerEvents {
    /** Loading 超时自动隐藏时触发 */
    'loading-timeout': () => void;
    /** 界面打开失败 */
    'open-error': (viewId: string, error: Error) => void;
}
