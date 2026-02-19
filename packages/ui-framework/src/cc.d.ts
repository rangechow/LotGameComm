/**
 * Minimal Cocos Creator type declarations for ui-framework package.
 * At runtime, the actual `cc` module is provided by Cocos Creator engine.
 * This file only declares the subset of APIs used by ui-framework.
 */
declare module 'cc' {
    // ─── Core ──────────────────────────────────────────────

    /** Returns true if the given object (Node, Component, etc.) has not been destroyed. */
    export function isValid(value: any, strictMode?: boolean): boolean;

    export class Node {
        name: string;
        parent: Node | null;
        active: boolean;
        children: readonly Node[];

        constructor(name?: string);
        addChild(child: Node): void;
        removeFromParent(): void;
        destroyAllChildren(): void;
        destroy(): boolean;
        getChildByName(name: string): Node | null;
        getComponent<T extends Component>(classConstructor: new (...args: any[]) => T): T | null;
        addComponent<T extends Component>(classConstructor: new (...args: any[]) => T): T;
        setSiblingIndex(index: number): void;

        on(type: string, callback: (...args: any[]) => void, target?: any): void;
        off(type: string, callback?: (...args: any[]) => void, target?: any): void;

        static EventType: {
            TOUCH_START: string;
            TOUCH_END: string;
            TOUCH_MOVE: string;
        };
    }

    export class Component {
        node: Node;
        enabled: boolean;

        schedule(callback: () => void, interval?: number, repeat?: number, delay?: number): void;
        scheduleOnce(callback: () => void, delay?: number): void;
        unscheduleAllCallbacks(): void;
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

    export class Label extends Component {
        string: string;
        fontSize: number;
        lineHeight: number;
        horizontalAlign: number;
        verticalAlign: number;
        color: Color;
        overflow: number;

        static HorizontalAlign: { CENTER: number; LEFT: number; RIGHT: number };
        static VerticalAlign: { CENTER: number; TOP: number; BOTTOM: number };
        static Overflow: { NONE: number; CLAMP: number; SHRINK: number; RESIZE_HEIGHT: number };
    }

    export class Sprite extends Component {
        color: Color;
        type: number;
        sizeMode: number;

        static Type: { SIMPLE: number; SLICED: number; TILED: number; FILLED: number };
        static SizeMode: { CUSTOM: number; TRIMMED: number; RAW: number };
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

    export class Size {
        width: number;
        height: number;
        constructor(width?: number, height?: number);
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

    // ─── Asset Management ──────────────────────────────────

    export class Asset {
        _uuid: string;
        name: string;
    }

    export class Prefab extends Asset {}

    export function instantiate(prefab: Prefab): Node;

    export namespace assetManager {
        function loadBundle(nameOrUrl: string, callback: (err: Error | null, bundle: Bundle) => void): void;
        function getBundle(name: string): Bundle | null;

        class Bundle {
            name: string;
            load<T extends Asset>(path: string, type: new (...args: any[]) => T, callback: (err: Error | null, asset: T) => void): void;
        }
    }

    // ─── View / Screen ──────────────────────────────────────

    export namespace view {
        function getVisibleSize(): Size;
    }

    // ─── Decorators ──────────────────────────────────────────

    export namespace _decorator {
        function ccclass(name?: string): ClassDecorator;
        function property(options?: any): PropertyDecorator;
    }
}
