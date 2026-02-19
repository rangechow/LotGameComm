import { Node, UITransform, UIOpacity, Widget, Sprite, Color, BlockInputEvents, isValid } from 'cc';
import { EventEmitter } from '@rangechow/game-events';
import {
    ViewType,
    ViewConfig,
    UILayerType,
    PopupOptions,
    ConfirmOptions,
    UIManagerEvents,
    ILayerProvider,
    IPrefabLoader,
} from './types.js';
import { UIView } from './ui-view.js';
import { UIPopup } from './ui-popup.js';
import { LayerManager } from './layers/layer-manager.js';
import { ToastManager } from './toast/toast-manager.js';
import { LoadingManager } from './loading/loading-manager.js';
import { DefaultPrefabLoader } from './default-prefab-loader.js';

/**
 * UIManager 配置
 */
export interface UIManagerConfig {
    /** Prefab 加载器，默认使用 DefaultPrefabLoader (cc.assetManager) */
    prefabLoader?: IPrefabLoader;
}

/**
 * 弹窗队列项
 */
interface PopupQueueItem {
    viewId: string;
    params?: any;
    options?: PopupOptions;
    resolve: (result: any) => void;
    reject: (error: Error) => void;
}

/**
 * 页面栈项
 */
interface PageStackItem {
    viewId: string;
    view: UIView;
}

/**
 * UI 管理器
 *
 * 管理界面栈（Page）、弹窗（Popup）、Toast 和 Loading。
 * 通过 Prefab 动态加载实例化界面，提供标准化生命周期管理。
 *
 * 支持两种使用方式:
 *   1. 单例（简单场景）:
 *      UIManager.getInstance().init(canvas);
 *   2. 构造注入（可测试/多实例场景）:
 *      const mgr = new UIManager({ prefabLoader: mockLoader });
 *      mgr.init(canvas);
 */
export class UIManager {

    private static _instance: UIManager | null = null;

    /**
     * 获取全局单例。如果尚未创建，使用默认配置创建。
     */
    static getInstance(config?: UIManagerConfig): UIManager {
        if (!UIManager._instance) {
            UIManager._instance = new UIManager(config);
        }
        return UIManager._instance;
    }

    // ─── 内部状态 ──────────────────────────────────────────

    private layerManager: LayerManager = new LayerManager();
    private toastManager!: ToastManager;
    private loadingManager!: LoadingManager;
    private eventBus: EventEmitter<UIManagerEvents> = new EventEmitter();
    private prefabLoader: IPrefabLoader;

    /** 界面注册表 */
    private registry: Map<string, ViewConfig> = new Map();
    /** 页面栈 */
    private pageStack: PageStackItem[] = [];
    /** 当前显示的弹窗 */
    private currentPopup: { view: UIPopup; maskNode: Node | null; resolve: (r: any) => void; reject: (e: Error) => void } | null = null;
    /** 弹窗队列 */
    private popupQueue: PopupQueueItem[] = [];
    /** 页面加载锁，防止并发 open/replace 导致栈损坏 */
    private _pageLoading: boolean = false;

    private initialized: boolean = false;

    constructor(config?: UIManagerConfig) {
        this.prefabLoader = config?.prefabLoader ?? new DefaultPrefabLoader();
    }

    // ─── 初始化 ──────────────────────────────────────────────

    /**
     * 初始化 UIManager
     * @param canvas - 场景中的 Canvas 节点
     */
    init(canvas: Node): void {
        if (this.initialized) {
            console.warn('[UIManager] 已初始化，跳过重复调用');
            return;
        }

        this.layerManager.init(canvas);
        this.toastManager = new ToastManager(this.layerManager);
        this.loadingManager = new LoadingManager(this.layerManager, this.eventBus);
        this.initialized = true;

        console.log('[UIManager] 初始化完成');
    }

    /**
     * 重新初始化层级结构（场景切换后调用）
     * 注册表保留，栈和弹窗清空
     */
    reinit(canvas: Node): void {
        // 清空页面栈
        this.pageStack = [];

        // reject 当前弹窗的 promise
        if (this.currentPopup) {
            const { view, maskNode, reject } = this.currentPopup;
            view.__doClose();
            view.node.removeFromParent();
            view.node.destroy();
            this.releasePrefab(view.viewId);
            if (maskNode) {
                maskNode.removeFromParent();
                maskNode.destroy();
            }
            reject(new Error('[UIManager] reinit: 场景切换，弹窗被清理'));
            this.currentPopup = null;
        }

        // reject 队列中所有弹窗的 promise
        for (const item of this.popupQueue) {
            item.reject(new Error('[UIManager] reinit: 场景切换，弹窗被清理'));
        }
        this.popupQueue = [];

        this.initialized = false;
        this.layerManager.destroy();
        this.init(canvas);
    }

    // ─── 事件 ──────────────────────────────────────────────

    /** 订阅 UIManager 事件 */
    on<K extends keyof UIManagerEvents>(event: K, callback: UIManagerEvents[K]): void {
        this.eventBus.on(event, callback as any);
    }

    /** 取消订阅 */
    off<K extends keyof UIManagerEvents>(event: K, callback: UIManagerEvents[K]): void {
        this.eventBus.off(event, callback as any);
    }

    // ─── 注册 ──────────────────────────────────────────────

    /**
     * 注册界面
     * @param viewId - 界面唯一标识
     * @param config - 界面配置（bundle、prefab 路径、类型）
     */
    register(viewId: string, config: ViewConfig): void {
        if (this.registry.has(viewId)) {
            console.warn(`[UIManager] 界面 "${viewId}" 已注册，将覆盖`);
        }
        this.registry.set(viewId, config);
    }

    /**
     * 批量注册
     */
    registerAll(configs: Record<string, ViewConfig>): void {
        for (const [viewId, config] of Object.entries(configs)) {
            this.register(viewId, config);
        }
    }

    // ─── 页面栈管理 ──────────────────────────────────────────

    /**
     * 打开页面（入栈）
     */
    async open(viewId: string, params?: any): Promise<UIView> {
        this.ensureInit();

        if (this._pageLoading) {
            throw new Error(`[UIManager] 页面加载中，请勿重复调用 open()`);
        }

        const config = this.registry.get(viewId);
        if (!config) {
            throw new Error(`[UIManager] 界面 "${viewId}" 未注册`);
        }

        if (config.type !== ViewType.Page) {
            throw new Error(`[UIManager] 界面 "${viewId}" 不是 Page 类型，请使用 showPopup()`);
        }

        // 隐藏当前栈顶
        const current = this.getTopPage();
        if (current) {
            await current.view.__doHide();
        }

        this._pageLoading = true;
        let view: UIView;
        try {
            view = await this.loadAndInstantiate(viewId, config, UILayerType.Page);
        } catch (err) {
            this._pageLoading = false;
            // 回滚：恢复之前隐藏的页面
            if (current) {
                await current.view.__doShow();
            }
            throw err;
        }
        this._pageLoading = false;

        // 入栈
        this.pageStack.push({ viewId, view });

        // 生命周期
        view.__doInit();
        await view.__doShow(params);

        return view;
    }

    /**
     * 关闭栈顶页面（出栈）
     */
    async close(): Promise<void> {
        this.ensureInit();

        const top = this.pageStack.pop();
        if (!top) {
            console.warn('[UIManager] 页面栈为空，无法 close');
            return;
        }

        top.view.__doClose();
        top.view.node.removeFromParent();
        top.view.node.destroy();
        this.releasePrefab(top.viewId);

        // 恢复上一页
        const newTop = this.getTopPage();
        if (newTop) {
            await newTop.view.__doShow();
        }
    }

    /**
     * 替换栈顶页面
     */
    async replace(viewId: string, params?: any): Promise<UIView> {
        this.ensureInit();

        if (this._pageLoading) {
            throw new Error(`[UIManager] 页面加载中，请勿重复调用 replace()`);
        }

        const config = this.registry.get(viewId);
        if (!config) {
            throw new Error(`[UIManager] 界面 "${viewId}" 未注册`);
        }

        // 先隐藏栈顶但不销毁，等新页面加载成功再销毁
        const top = this.getTopPage();
        if (top) {
            await top.view.__doHide();
        }

        this._pageLoading = true;
        let view: UIView;
        try {
            view = await this.loadAndInstantiate(viewId, config, UILayerType.Page);
        } catch (err) {
            this._pageLoading = false;
            // 回滚：恢复之前隐藏的页面
            if (top) {
                await top.view.__doShow();
            }
            throw err;
        }
        this._pageLoading = false;

        // 加载成功后再销毁旧栈顶
        if (top) {
            this.pageStack.pop();
            top.view.__doClose();
            top.view.node.removeFromParent();
            top.view.node.destroy();
            this.releasePrefab(top.viewId);
        }

        this.pageStack.push({ viewId, view });
        view.__doInit();
        await view.__doShow(params);

        return view;
    }

    /**
     * 关闭所有页面
     */
    closeAll(): void {
        this.ensureInit();

        while (this.pageStack.length > 0) {
            const item = this.pageStack.pop()!;
            item.view.__doClose();
            if (isValid(item.view.node)) {
                item.view.node.removeFromParent();
                item.view.node.destroy();
            }
            this.releasePrefab(item.viewId);
        }
    }

    /**
     * 获取当前栈顶页面
     */
    getTopPage(): PageStackItem | null {
        return this.pageStack.length > 0 ? this.pageStack[this.pageStack.length - 1] : null;
    }

    /**
     * 获取页面栈深度
     */
    getStackDepth(): number {
        return this.pageStack.length;
    }

    // ─── 弹窗管理 ──────────────────────────────────────────

    /**
     * 显示弹窗，返回 Promise
     */
    showPopup<T = any>(viewId: string, params?: any, options?: PopupOptions): Promise<T> {
        this.ensureInit();

        return new Promise<T>((resolve, reject) => {
            const config = this.registry.get(viewId);
            if (!config) {
                reject(new Error(`[UIManager] 界面 "${viewId}" 未注册`));
                return;
            }

            const item: PopupQueueItem = { viewId, params, options, resolve, reject };

            if (this.currentPopup) {
                // 已有弹窗，排队
                this.popupQueue.push(item);
            } else {
                this.showPopupInternal(item);
            }
        });
    }

    /**
     * 通用确认框快捷方法
     */
    async showConfirm(options: ConfirmOptions): Promise<boolean> {
        const result = await this.showPopup('__ConfirmDialog__', options);
        return result === true;
    }

    private async showPopupInternal(item: PopupQueueItem): Promise<void> {
        const config = this.registry.get(item.viewId);
        if (!config) {
            item.reject(new Error(`[UIManager] 界面 "${item.viewId}" 未注册`));
            return;
        }

        try {
            const view = await this.loadAndInstantiate(item.viewId, config, UILayerType.Popup);

            if (!(view instanceof UIPopup)) {
                // 兼容非 UIPopup 子类：包装 resolve
                console.warn(`[UIManager] 弹窗 "${item.viewId}" 的脚本未继承 UIPopup`);
            }

            // 创建遮罩
            const maskNode = this.createMask(item.options);
            const popupLayer = this.layerManager.getLayer(UILayerType.Popup);
            if (popupLayer && maskNode) {
                popupLayer.addChild(maskNode);
                // 遮罩点击处理
                if (item.options?.closeOnMask) {
                    maskNode.on(Node.EventType.TOUCH_END, () => {
                        this.dismissCurrentPopup(null);
                    });
                }
            }

            // 先存储 resolve/reject，再设置回调和调用生命周期
            // 避免 onShow 中同步调用 resolvePopup 时 resolve 尚未赋值
            this.currentPopup = { view: view as UIPopup, maskNode, resolve: item.resolve, reject: item.reject };

            // 设置弹窗 resolve
            if (view instanceof UIPopup) {
                view.__setResolve((result: any) => {
                    this.dismissCurrentPopup(result);
                });
            }

            view.__doInit();
            await view.__doShow(item.params);
        } catch (err) {
            item.reject(err as Error);
        }
    }

    private dismissCurrentPopup(result: any): void {
        if (!this.currentPopup) return;

        const { view, maskNode, resolve } = this.currentPopup;
        const popupViewId = view.viewId;

        // 清理
        view.__doClose();
        view.node.removeFromParent();
        view.node.destroy();
        this.releasePrefab(popupViewId);

        if (maskNode) {
            maskNode.removeFromParent();
            maskNode.destroy();
        }

        this.currentPopup = null;

        // 返回结果
        if (resolve) {
            resolve(result);
        }

        // 处理队列中的下一个
        if (this.popupQueue.length > 0) {
            const next = this.popupQueue.shift()!;
            this.showPopupInternal(next);
        }
    }

    private createMask(options?: PopupOptions): Node | null {
        const maskNode = new Node('PopupMask');

        const transform = maskNode.addComponent(UITransform);
        transform.setAnchorPoint(0.5, 0.5);

        // 撑满
        const widget = maskNode.addComponent(Widget);
        widget.isAlignTop = true;
        widget.isAlignBottom = true;
        widget.isAlignLeft = true;
        widget.isAlignRight = true;
        widget.top = 0;
        widget.bottom = 0;
        widget.left = 0;
        widget.right = 0;
        widget.alignMode = Widget.AlignMode.ALWAYS;

        // 添加 Sprite 作为可渲染组件，否则 UIOpacity 无效果
        const sprite = maskNode.addComponent(Sprite);
        sprite.type = Sprite.Type.SIMPLE;
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.color = new Color(0, 0, 0, 255);

        // 半透明
        const opacity = maskNode.addComponent(UIOpacity);
        opacity.opacity = options?.maskOpacity ?? 150;

        // 阻断下层事件
        maskNode.addComponent(BlockInputEvents);

        return maskNode;
    }

    // ─── Toast ──────────────────────────────────────────────

    /**
     * 显示 Toast 轻量提示
     */
    showToast(text: string, duration?: number): void {
        this.ensureInit();
        this.toastManager.showToast(text, duration);
    }

    // ─── Loading ──────────────────────────────────────────────

    /**
     * 显示 Loading 遮罩
     */
    showLoading(text?: string, timeout?: number): void {
        this.ensureInit();
        this.loadingManager.showLoading(text, timeout);
    }

    /**
     * 隐藏 Loading 遮罩
     */
    hideLoading(): void {
        this.ensureInit();
        this.loadingManager.hideLoading();
    }

    // ─── Prefab 加载 ──────────────────────────────────────────

    private async loadAndInstantiate(viewId: string, config: ViewConfig, layerType: UILayerType): Promise<UIView> {
        let node: Node;
        try {
            node = await this.prefabLoader.loadAndInstantiate(config.bundle, config.prefab);
        } catch (err) {
            const error = new Error(`[UIManager] ${(err as Error).message}`);
            this.eventBus.emit('open-error', viewId, error);
            throw error;
        }

        const layer = this.layerManager.getLayer(layerType);
        if (!layer) {
            node.destroy();
            throw new Error(`[UIManager] 层 "${layerType}" 不存在`);
        }

        layer.addChild(node);

        // 获取 UIView 组件
        let view = node.getComponent(UIView as any) as UIView | null;
        if (!view) {
            view = node.getComponent(UIPopup as any) as UIView | null;
        }
        if (!view) {
            node.destroy();
            throw new Error(`[UIManager] Prefab "${config.prefab}" 根节点缺少 UIView/UIPopup 组件`);
        }

        // 设置属性
        view.viewId = viewId;
        view.viewType = config.type;

        // 绑定 close 方法
        view.close = () => {
            if (config.type === ViewType.Page) {
                this.close();
            } else {
                this.dismissCurrentPopup(null);
            }
        };

        return view;
    }

    // ─── 工具方法 ──────────────────────────────────────────

    private ensureInit(): void {
        if (!this.initialized) {
            throw new Error('[UIManager] 尚未初始化，请先调用 init(canvas)');
        }
    }

    /**
     * 释放 viewId 对应的 Prefab 缓存引用
     */
    private releasePrefab(viewId: string): void {
        const config = this.registry.get(viewId);
        if (config) {
            this.prefabLoader.release(config.bundle, config.prefab);
        }
    }

    /**
     * 销毁 UIManager（重置单例）
     */
    destroy(): void {
        this.closeAll();

        // 关闭弹窗并 reject promise
        if (this.currentPopup) {
            const { view, maskNode, reject } = this.currentPopup;
            view.__doClose();
            if (isValid(view.node)) {
                view.node.removeFromParent();
                view.node.destroy();
            }
            this.releasePrefab(view.viewId);
            if (maskNode && isValid(maskNode)) {
                maskNode.removeFromParent();
                maskNode.destroy();
            }
            reject(new Error('UIManager destroyed'));
            this.currentPopup = null;
        }
        this.popupQueue.forEach(item => item.reject(new Error('UIManager destroyed')));
        this.popupQueue = [];

        this.toastManager?.destroy();
        this.loadingManager?.destroy();
        this.layerManager.destroy();
        this.eventBus.removeAllListeners();

        this.registry.clear();
        this.initialized = false;
        UIManager._instance = null;
    }
}
