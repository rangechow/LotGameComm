import { ViewType } from './types.js';
import { UIView } from './ui-view.js';

/**
 * 弹窗界面基类
 *
 * 继承 UIView，增加 Promise 化的弹窗结果机制。
 * 弹窗子类在用户操作后调用 resolvePopup(result) 来关闭弹窗并返回结果。
 */
export abstract class UIPopup extends UIView {

    public override viewType: ViewType = ViewType.Popup;

    /** Promise resolve 回调，由 UIManager 在 showPopup 时注入 */
    private _resolveCallback: ((result: any) => void) | null = null;

    /** 设置 resolve 回调（UIManager 内部使用） */
    public __setResolve(resolve: (result: any) => void): void {
        this._resolveCallback = resolve;
    }

    /**
     * 关闭弹窗并返回结果
     * 子类在用户操作后调用此方法
     *
     * @param result - 返回给 showPopup() 调用方的结果
     */
    protected resolvePopup(result: any = null): void {
        if (this._resolveCallback) {
            this._resolveCallback(result);
            this._resolveCallback = null;
        }
        this.close();
    }

    /**
     * 遮罩点击时调用（由 UIManager 触发）
     * 默认不做任何事。当 closeOnMask=true 时 UIManager 会直接 dismiss。
     */
    public __onMaskClicked(): void {
        // 由 UIManager 根据 closeOnMask 配置决定是否调用 resolvePopup(null)
    }
}
