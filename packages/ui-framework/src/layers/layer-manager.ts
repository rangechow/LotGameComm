import { Node, UITransform, Widget, isValid } from 'cc';
import { UILayerType } from '../types.js';

/**
 * 层级顺序配置（越大越靠前）
 */
const LAYER_ORDER: Record<UILayerType, number> = {
    [UILayerType.Page]: 0,
    [UILayerType.Popup]: 1,
    [UILayerType.Loading]: 2,
    [UILayerType.Toast]: 3,
};

/**
 * 层级管理器
 *
 * 在 Canvas 下创建 UIRoot 节点，并按固定顺序创建分层子节点。
 * 所有 UI 界面按类型挂载到对应层节点。
 */
export class LayerManager {

    private uiRoot: Node | null = null;
    private layers: Map<UILayerType, Node> = new Map();

    /**
     * 初始化层级结构
     * @param canvas - Canvas 节点
     */
    init(canvas: Node): void {
        // 查找或创建 UIRoot
        let uiRoot = canvas.getChildByName('UIRoot');
        if (!uiRoot) {
            uiRoot = new Node('UIRoot');
            canvas.addChild(uiRoot);

            // UIRoot 撑满 Canvas
            const transform = uiRoot.addComponent(UITransform);
            const canvasTransform = canvas.getComponent(UITransform);
            if (canvasTransform) {
                transform.setContentSize(canvasTransform.width, canvasTransform.height);
            }
            const widget = uiRoot.addComponent(Widget);
            widget.isAlignTop = true;
            widget.isAlignBottom = true;
            widget.isAlignLeft = true;
            widget.isAlignRight = true;
            widget.top = 0;
            widget.bottom = 0;
            widget.left = 0;
            widget.right = 0;
            widget.alignMode = Widget.AlignMode.ALWAYS;
        }

        this.uiRoot = uiRoot;

        // 按顺序创建各层
        const sortedLayers = Object.values(UILayerType).sort(
            (a, b) => LAYER_ORDER[a] - LAYER_ORDER[b]
        );

        for (const layerType of sortedLayers) {
            let layerNode = uiRoot.getChildByName(layerType);
            if (!layerNode) {
                layerNode = new Node(layerType);
                uiRoot.addChild(layerNode);

                // 每层撑满 UIRoot
                const transform = layerNode.addComponent(UITransform);
                const rootTransform = uiRoot.getComponent(UITransform);
                if (rootTransform) {
                    transform.setContentSize(rootTransform.width, rootTransform.height);
                }
                const widget = layerNode.addComponent(Widget);
                widget.isAlignTop = true;
                widget.isAlignBottom = true;
                widget.isAlignLeft = true;
                widget.isAlignRight = true;
                widget.top = 0;
                widget.bottom = 0;
                widget.left = 0;
                widget.right = 0;
                widget.alignMode = Widget.AlignMode.ALWAYS;
            }
            this.layers.set(layerType, layerNode);
        }
    }

    /**
     * 获取指定类型的层节点
     */
    getLayer(type: UILayerType): Node | null {
        return this.layers.get(type) || null;
    }

    /**
     * 获取 UIRoot 节点
     */
    getUIRoot(): Node | null {
        return this.uiRoot;
    }

    /**
     * 销毁层级结构
     */
    destroy(): void {
        if (this.uiRoot && isValid(this.uiRoot)) {
            this.uiRoot.destroyAllChildren();
            this.uiRoot.removeFromParent();
            this.uiRoot.destroy();
        }
        this.uiRoot = null;
        this.layers.clear();
    }
}
