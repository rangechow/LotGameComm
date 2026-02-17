import { Component } from 'cc';
import { ViewType } from './types.js';

/**
 * UI 界面基类
 *
 * 所有 UI 界面 Prefab 的根节点脚本应继承此类。
 * UIManager 通过调用生命周期钩子管理界面状态。
 */
export abstract class UIView extends Component {

    /** 界面唯一标识，由 UIManager 在实例化时设置 */
    public viewId: string = '';

    /** 界面类型，由 UIManager 在实例化时设置 */
    public viewType: ViewType = ViewType.Page;

    /** 是否已执行过 onInit */
    private _initialized: boolean = false;

    /** UIManager 内部调用：确保 onInit 只执行一次 */
    public __doInit(): void {
        if (this._initialized) return;
        this._initialized = true;
        this.onInit();
    }

    /** UIManager 内部调用：显示界面（支持异步动画） */
    public async __doShow(params?: any): Promise<void> {
        this.node.active = true;
        this.onShow(params);
        await this.onShowAnimation();
    }

    /** UIManager 内部调用：隐藏界面（支持异步动画） */
    public async __doHide(): Promise<void> {
        this.onHide();
        await this.onHideAnimation();
        this.node.active = false;
    }

    /** UIManager 内部调用：关闭界面 */
    public __doClose(): void {
        this.onClose();
    }

    // ─── 子类可覆写的生命周期钩子 ──────────────────────────

    /**
     * 首次创建时调用（仅一次）
     * 用于初始化界面内部状态、查找子节点引用等
     */
    protected onInit(): void {}

    /**
     * 每次界面显示时调用
     * @param params - 打开界面时传入的参数
     */
    protected onShow(params?: any): void {}

    /**
     * 界面被隐藏/遮挡时调用
     */
    protected onHide(): void {}

    /**
     * 界面关闭销毁前调用
     * 用于清理资源、取消事件监听等
     */
    protected onClose(): void {}

    /**
     * 界面显示动画钩子（可选）
     * 子类覆写此方法实现异步入场动画，UIManager 会等待 Promise 完成。
     * 默认立即 resolve。
     */
    protected onShowAnimation(): Promise<void> {
        return Promise.resolve();
    }

    /**
     * 界面隐藏动画钩子（可选）
     * 子类覆写此方法实现异步退场动画，UIManager 会等待 Promise 完成。
     * 默认立即 resolve。
     */
    protected onHideAnimation(): Promise<void> {
        return Promise.resolve();
    }

    // ─── 便捷方法 ──────────────────────────────────────────

    /**
     * 主动关闭自己
     * 通过延迟导入避免循环依赖，运行时由 UIManager 处理
     */
    public close(): void {
        // 由 UIManager 在实例化后注入实际实现
        console.warn(`[UIView] close() 未绑定 UIManager，viewId=${this.viewId}`);
    }
}
