import { Node, Label, UITransform, UIOpacity, Widget, Color, BlockInputEvents } from 'cc';
import { UILayerType } from '../types.js';
import type { ILayerProvider } from '../types.js';
import type { EventEmitter } from '@rangechow/game-events';
import type { UIManagerEvents } from '../types.js';

const DEFAULT_TIMEOUT = 15000;

/**
 * Loading 遮罩管理器
 *
 * 引用计数机制：多处 showLoading 需对应相同次数 hideLoading 才会隐藏。
 * 超时保护：超过配置时间自动隐藏并触发事件。
 */
export class LoadingManager {

    private layerProvider: ILayerProvider;
    private eventBus: EventEmitter<UIManagerEvents>;

    private refCount: number = 0;
    private loadingNode: Node | null = null;
    private labelComp: Label | null = null;
    private timeoutMs: number = DEFAULT_TIMEOUT;
    private timeoutTimer: ReturnType<typeof setTimeout> | null = null;

    constructor(layerProvider: ILayerProvider, eventBus: EventEmitter<UIManagerEvents>) {
        this.layerProvider = layerProvider;
        this.eventBus = eventBus;
    }

    /**
     * 显示 Loading 遮罩
     * @param text - 可选的显示文字
     * @param timeout - 超时时间(ms)，默认 15000，0 表示不超时
     */
    showLoading(text?: string, timeout?: number): void {
        this.refCount++;

        const timeoutChanged = timeout !== undefined && timeout !== this.timeoutMs;
        if (timeout !== undefined) {
            this.timeoutMs = timeout;
        }

        if (this.refCount === 1) {
            this.createLoadingNode(text);
            this.startTimeout();
        } else {
            if (text && this.labelComp) {
                this.labelComp.string = text;
            }
            // 超时值变化时重启定时器
            if (timeoutChanged) {
                this.startTimeout();
            }
        }
    }

    /**
     * 隐藏 Loading 遮罩
     */
    hideLoading(): void {
        if (this.refCount <= 0) {
            this.refCount = 0;
            return;
        }

        this.refCount--;

        if (this.refCount === 0) {
            this.removeLoadingNode();
            this.clearTimeout();
        }
    }

    /**
     * 强制隐藏（重置引用计数）
     */
    forceHide(): void {
        this.refCount = 0;
        this.removeLoadingNode();
        this.clearTimeout();
    }

    /**
     * 获取当前引用计数
     */
    getRefCount(): number {
        return this.refCount;
    }

    private createLoadingNode(text?: string): void {
        const layer = this.layerProvider.getLayer(UILayerType.Loading);
        if (!layer) {
            console.warn('[LoadingManager] LoadingLayer 不存在');
            return;
        }

        // 避免重复创建
        if (this.loadingNode) return;

        // 全屏遮罩节点
        const node = new Node('LoadingOverlay');
        const transform = node.addComponent(UITransform);
        transform.setAnchorPoint(0.5, 0.5);

        // 撑满父节点
        const widget = node.addComponent(Widget);
        widget.isAlignTop = true;
        widget.isAlignBottom = true;
        widget.isAlignLeft = true;
        widget.isAlignRight = true;
        widget.top = 0;
        widget.bottom = 0;
        widget.left = 0;
        widget.right = 0;
        widget.alignMode = Widget.AlignMode.ALWAYS;

        // 半透明背景
        const opacity = node.addComponent(UIOpacity);
        opacity.opacity = 150;

        // 阻断下层事件
        node.addComponent(BlockInputEvents);

        // 文字 Label
        if (text) {
            const labelNode = new Node('Label');
            node.addChild(labelNode);

            const labelTransform = labelNode.addComponent(UITransform);
            labelTransform.setAnchorPoint(0.5, 0.5);

            const label = labelNode.addComponent(Label);
            label.string = text;
            label.fontSize = 32;
            label.lineHeight = 36;
            label.color = new Color(255, 255, 255, 255);
            label.horizontalAlign = Label.HorizontalAlign.CENTER;
            label.verticalAlign = Label.VerticalAlign.CENTER;
            this.labelComp = label;
        }

        layer.addChild(node);
        this.loadingNode = node;
    }

    private removeLoadingNode(): void {
        if (this.loadingNode) {
            this.loadingNode.removeFromParent();
            this.loadingNode.destroy();
            this.loadingNode = null;
            this.labelComp = null;
        }
    }

    private startTimeout(): void {
        this.clearTimeout();

        if (this.timeoutMs <= 0) return;

        this.timeoutTimer = setTimeout(() => {
            if (this.refCount > 0) {
                console.warn(`[LoadingManager] Loading 超时 (${this.timeoutMs}ms)，强制隐藏`);
                this.forceHide();
                this.eventBus.emit('loading-timeout');
            }
        }, this.timeoutMs);
    }

    private clearTimeout(): void {
        if (this.timeoutTimer) {
            clearTimeout(this.timeoutTimer);
            this.timeoutTimer = null;
        }
    }

    destroy(): void {
        this.forceHide();
    }
}
