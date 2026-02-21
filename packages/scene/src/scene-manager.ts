import {
    Node,
    UITransform,
    UIOpacity,
    Sprite,
    SpriteFrame,
    Widget,
    BlockInputEvents,
    Color,
    tween,
    director,
    builtinResMgr,
} from 'cc';
import type { SceneTransitionOptions } from './types.js';

interface OverlayResult {
    node: Node;
    uiOpacity: UIOpacity;
}

/**
 * SceneManager — unified scene switching with optional fade transitions
 * and inter-scene data passing.
 *
 * Pure static class; does NOT extend Cocos Component.
 */
export class SceneManager {
    private static _currentScene: string = '';
    private static _switching: boolean = false;
    private static _sceneData: Record<string, unknown> | null = null;

    /** Name of the currently loaded scene. */
    static get currentScene(): string {
        return this._currentScene;
    }

    /** Whether a scene switch is in progress. */
    static get isSwitching(): boolean {
        return this._switching;
    }

    // ─── Public API ──────────────────────────────────────

    /**
     * Initialize SceneManager with the current scene name.
     * Call once at app startup so `currentScene` reflects the initial scene
     * loaded by Cocos Build Settings (before any SceneManager.loadScene call).
     */
    static init(currentScene?: string): void {
        if (currentScene) {
            this._currentScene = currentScene;
        } else {
            const scene = director.getScene();
            this._currentScene = scene?.name ?? '';
        }
    }

    /**
     * Load a scene by name.
     *
     * @param name    - Scene name (must match Cocos project settings)
     * @param data    - Optional data to pass to the new scene (consumed via `getData()`)
     * @param options - Transition options (fade, durations, color)
     */
    static async loadScene(
        name: string,
        data?: Record<string, unknown> | null,
        options?: SceneTransitionOptions,
    ): Promise<void> {
        if (this._switching) {
            console.warn(`[SceneManager] Already switching scene, ignoring loadScene("${name}")`);
            return;
        }

        this._switching = true;

        try {
            const useFade = options?.fade === true;

            // ── Fade-out on old scene ────────────────────
            if (useFade) {
                await this.fadeOut(options!);
            }

            // ── Load the new scene ───────────────────────
            await this.loadSceneInternal(name);
            this._currentScene = name;

            // Store data only after scene loaded successfully,
            // so a failed switch won't pollute getData() in the old scene.
            this._sceneData = data ?? null;

            // ── Fade-in on new scene ─────────────────────
            if (useFade) {
                await this.fadeIn(options!);
            }
        } finally {
            this._switching = false;
        }
    }

    /**
     * Preload a scene's resources without switching.
     *
     * @param name       - Scene name
     * @param onProgress - Progress callback (completed, total)
     */
    static preloadScene(
        name: string,
        onProgress?: (completed: number, total: number) => void,
    ): Promise<void> {
        return new Promise<void>((resolve, reject) => {
            director.preloadScene(
                name,
                onProgress
                    ? (completedCount, totalCount) => onProgress(completedCount, totalCount)
                    : undefined,
                (error) => {
                    if (error) {
                        reject(error);
                    } else {
                        resolve();
                    }
                },
            );
        });
    }

    /**
     * Retrieve and consume inter-scene data.
     * Returns `null` if no data was passed or already consumed.
     */
    static getData<T extends Record<string, unknown>>(): T | null {
        const data = this._sceneData as T | null;
        this._sceneData = null;
        return data;
    }

    /**
     * Peek at inter-scene data without consuming it.
     */
    static peekData<T extends Record<string, unknown>>(): T | null {
        return this._sceneData as T | null;
    }

    // ─── Internal helpers ────────────────────────────────

    private static loadSceneInternal(name: string): Promise<void> {
        return new Promise<void>((resolve, reject) => {
            let settled = false;
            const success = director.loadScene(name, () => {
                if (!settled) {
                    settled = true;
                    resolve();
                }
            });
            if (!success && !settled) {
                settled = true;
                reject(new Error(`[SceneManager] Failed to load scene "${name}". Is it in the build settings?`));
            }
        });
    }

    /**
     * Create a full-screen overlay node attached to the current scene's Canvas.
     * Returns the node and its UIOpacity component for tween control.
     */
    private static createOverlay(color: Color, initialOpacity: number): OverlayResult | null {
        const scene = director.getScene();
        if (!scene) return null;
        const canvas = scene.getChildByName('Canvas');
        if (!canvas) return null;

        const overlay = new Node('SceneTransitionOverlay');

        const transform = overlay.addComponent(UITransform);
        transform.setAnchorPoint(0.5, 0.5);

        // Full-screen via Widget(ALWAYS)
        const widget = overlay.addComponent(Widget);
        widget.isAlignTop = true;
        widget.isAlignBottom = true;
        widget.isAlignLeft = true;
        widget.isAlignRight = true;
        widget.top = 0;
        widget.bottom = 0;
        widget.left = 0;
        widget.right = 0;
        widget.alignMode = Widget.AlignMode.ALWAYS;

        // Sprite as renderable (required for UIOpacity to work)
        const sprite = overlay.addComponent(Sprite);
        sprite.type = Sprite.Type.SIMPLE;
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        // Use builtin default SpriteFrame to ensure rendering across all Cocos 3.x versions
        try {
            sprite.spriteFrame = builtinResMgr.get<SpriteFrame>('ui-sprite-splash');
        } catch {
            // Fallback: some engine versions use a different key or work without SpriteFrame
        }
        sprite.color = new Color(color.r, color.g, color.b, 255);

        // Opacity control via UIOpacity component
        const uiOpacity = overlay.addComponent(UIOpacity);
        uiOpacity.opacity = initialOpacity;

        // Block input during transition
        overlay.addComponent(BlockInputEvents);

        canvas.addChild(overlay);
        // Push to top of sibling order
        overlay.setSiblingIndex(Number.MAX_SAFE_INTEGER);

        return { node: overlay, uiOpacity };
    }

    /**
     * Fade-out: overlay goes from transparent (0) to opaque (255) on the old scene.
     */
    private static fadeOut(options: SceneTransitionOptions): Promise<void> {
        const duration = options.fadeOutDuration ?? 0.3;
        const color = options.fadeColor ?? new Color(0, 0, 0, 255);

        const result = this.createOverlay(color, 0);
        if (!result) {
            return Promise.resolve();
        }

        return new Promise<void>((resolve) => {
            tween(result.uiOpacity)
                .to(duration, { opacity: 255 })
                .call(() => {
                    result.node.destroy();
                    resolve();
                })
                .start();
        });
    }

    /**
     * Fade-in: overlay goes from opaque (255) to transparent (0) on the new scene,
     * then the overlay is destroyed.
     */
    private static fadeIn(options: SceneTransitionOptions): Promise<void> {
        const duration = options.fadeInDuration ?? 0.3;
        const color = options.fadeColor ?? new Color(0, 0, 0, 255);

        const result = this.createOverlay(color, 255);
        if (!result) {
            return Promise.resolve();
        }

        return new Promise<void>((resolve) => {
            tween(result.uiOpacity)
                .to(duration, { opacity: 0 })
                .call(() => {
                    result.node.destroy();
                    resolve();
                })
                .start();
        });
    }
}
