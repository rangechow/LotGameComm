/**
 * Minimal Cocos Creator type declarations for @rangechow/scene package.
 * At runtime, the actual `cc` module is provided by Cocos Creator engine.
 * This file only declares the subset of APIs used by scene-manager.
 */
declare module 'cc' {
    // ─── Core ──────────────────────────────────────────────

    export class Node {
        name: string;
        parent: Node | null;
        active: boolean;

        constructor(name?: string);
        addChild(child: Node): void;
        removeFromParent(): void;
        destroy(): boolean;
        getChildByName(name: string): Node | null;
        addComponent<T extends Component>(classConstructor: new (...args: any[]) => T): T;

        setSiblingIndex(index: number): void;
    }

    export class Component {
        node: Node;
        enabled: boolean;
    }

    // ─── Director / Scene ──────────────────────────────────

    export namespace director {
        function getScene(): Node | null;
        function loadScene(sceneName: string, onLaunched?: () => void): boolean;
        function preloadScene(
            sceneName: string,
            onProgress?: (completedCount: number, totalCount: number, item: any) => void,
            onLoaded?: (error: Error | null) => void,
        ): void;
    }

    // ─── UI Components ──────────────────────────────────────

    export class UITransform extends Component {
        width: number;
        height: number;
        setContentSize(width: number, height: number): void;
        setAnchorPoint(x: number, y: number): void;
    }

    export class UIOpacity extends Component {
        opacity: number;
    }

    export class SpriteFrame {
        constructor();
    }

    export class Sprite extends Component {
        color: Color;
        spriteFrame: SpriteFrame | null;
        type: number;
        sizeMode: number;

        static Type: { SIMPLE: number; SLICED: number; TILED: number; FILLED: number };
        static SizeMode: { CUSTOM: number; TRIMMED: number; RAW: number };
    }

    export namespace builtinResMgr {
        function get<T>(uuid: string): T;
    }

    export class Widget extends Component {
        isAlignTop: boolean;
        isAlignBottom: boolean;
        isAlignLeft: boolean;
        isAlignRight: boolean;
        top: number;
        bottom: number;
        left: number;
        right: number;
        alignMode: number;

        static AlignMode: { ONCE: number; ON_WINDOW_RESIZE: number; ALWAYS: number };
    }

    export class BlockInputEvents extends Component {}

    // ─── Graphics / Color ────────────────────────────────────

    export class Color {
        r: number;
        g: number;
        b: number;
        a: number;
        constructor(r?: number, g?: number, b?: number, a?: number);
    }

    // ─── Tween ──────────────────────────────────────────────

    export function tween<T>(target: T): Tween<T>;

    export class Tween<T> {
        to(duration: number, props: Partial<Record<string, any>>, opts?: any): Tween<T>;
        delay(duration: number): Tween<T>;
        call(callback: () => void): Tween<T>;
        start(): Tween<T>;
        stop(): Tween<T>;
        removeSelf(): Tween<T>;
    }
}
