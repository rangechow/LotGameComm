import { Node, Label, UITransform, UIOpacity, Color, tween, Tween } from 'cc';
import { UILayerType } from '../types.js';
import type { ILayerProvider } from '../types.js';

/**
 * Toast 管理器
 *
 * 动态创建 Label 节点显示轻量提示，支持队列、自动消失、touch 穿透。
 */
export class ToastManager {

    private layerProvider: ILayerProvider;
    private queue: Array<{ text: string; duration: number }> = [];
    private showing: boolean = false;
    private activeTween: Tween<UIOpacity> | null = null;
    private activeNode: Node | null = null;

    /** Toast 默认配置 */
    private fontSize: number = 28;
    private bgColor: Color = new Color(0, 0, 0, 180);
    private textColor: Color = new Color(255, 255, 255, 255);
    private paddingH: number = 40;
    private paddingV: number = 20;

    constructor(layerProvider: ILayerProvider) {
        this.layerProvider = layerProvider;
    }

    /**
     * 显示 Toast 消息
     * @param text - 显示文字
     * @param duration - 持续时间(ms)，默认 2000
     */
    showToast(text: string, duration: number = 2000): void {
        this.queue.push({ text, duration });
        if (!this.showing) {
            this.showNext();
        }
    }

    private showNext(): void {
        if (this.queue.length === 0) {
            this.showing = false;
            return;
        }

        this.showing = true;
        const { text, duration } = this.queue.shift()!;

        const layer = this.layerProvider.getLayer(UILayerType.Toast);
        if (!layer) {
            console.warn('[ToastManager] ToastLayer 不存在');
            this.showing = false;
            return;
        }

        // 创建 Toast 节点
        const toastNode = this.createToastNode(text);
        layer.addChild(toastNode);
        this.activeNode = toastNode;

        // 淡入
        const opacity = toastNode.getComponent(UIOpacity) || toastNode.addComponent(UIOpacity);
        opacity.opacity = 0;

        this.activeTween = tween(opacity)
            .to(0.15, { opacity: 255 })
            .delay(duration / 1000)
            .to(0.3, { opacity: 0 })
            .call(() => {
                toastNode.removeFromParent();
                toastNode.destroy();
                this.activeTween = null;
                this.activeNode = null;
                this.showNext();
            })
            .start();
    }

    private createToastNode(text: string): Node {
        const node = new Node('Toast');

        // UITransform 居中
        const transform = node.addComponent(UITransform);
        transform.setAnchorPoint(0.5, 0.5);

        // 文字 Label
        const labelNode = new Node('Label');
        node.addChild(labelNode);

        const labelTransform = labelNode.addComponent(UITransform);
        labelTransform.setAnchorPoint(0.5, 0.5);

        const label = labelNode.addComponent(Label);
        label.string = text;
        label.fontSize = this.fontSize;
        label.lineHeight = this.fontSize + 4;
        label.color = this.textColor;
        label.horizontalAlign = Label.HorizontalAlign.CENTER;
        label.verticalAlign = Label.VerticalAlign.CENTER;
        label.overflow = Label.Overflow.NONE;

        // 根据文字预估尺寸设置背景（区分全角/半角字符）
        let estimatedWidth = this.paddingH * 2;
        for (let i = 0; i < text.length; i++) {
            const code = text.charCodeAt(i);
            // CJK Unified Ideographs, CJK symbols, fullwidth forms, Hangul, Kana
            if (code > 0x2E7F) {
                estimatedWidth += this.fontSize;
            } else {
                estimatedWidth += this.fontSize * 0.55;
            }
        }
        const estimatedHeight = this.fontSize + this.paddingV * 2;
        transform.setContentSize(estimatedWidth, estimatedHeight);

        return node;
    }

    /**
     * 清空队列并停止当前 Toast
     */
    clear(): void {
        this.queue = [];
        if (this.activeTween) {
            this.activeTween.stop();
            this.activeTween = null;
        }
        if (this.activeNode) {
            this.activeNode.removeFromParent();
            this.activeNode.destroy();
            this.activeNode = null;
        }
        this.showing = false;
    }

    destroy(): void {
        this.clear();
    }
}
