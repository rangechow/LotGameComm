/**
 * Mock for Cocos Creator 'cc' module used by SceneManager tests.
 *
 * Provides minimal stubs for director, Node, tween, and UI components
 * so that SceneManager's pure logic can be tested without the real engine.
 */

// ─── Track loadScene calls for assertions ────────────────
let _loadSceneCallback: (() => void) | null = null;
let _loadSceneResult = true;
let _preloadSceneCallback: ((error: Error | null) => void) | null = null;
let _preloadSceneProgressCallback:
    | ((completed: number, total: number, item: any) => void)
    | undefined = undefined;
let _currentSceneNode: any = null;

export function __setLoadSceneResult(result: boolean): void {
    _loadSceneResult = result;
}

/** Flush the pending loadScene callback (simulates async scene loaded). */
export function __flushLoadScene(): void {
    _loadSceneCallback?.();
    _loadSceneCallback = null;
}

/** Flush the pending preloadScene callback. */
export function __flushPreloadScene(error: Error | null = null): void {
    _preloadSceneCallback?.(error);
    _preloadSceneCallback = null;
}

/** Get the preload progress callback for manual triggering. */
export function __getPreloadProgressCallback() {
    return _preloadSceneProgressCallback;
}

export function __setCurrentScene(node: any): void {
    _currentSceneNode = node;
}

// ─── director mock ───────────────────────────────────────

export const director = {
    getScene: () => _currentSceneNode,
    loadScene: (name: string, onLaunched?: () => void): boolean => {
        if (_loadSceneResult) {
            _loadSceneCallback = onLaunched ?? null;
            // Auto-flush synchronously to simulate instant load (tests can override)
            Promise.resolve().then(() => {
                _loadSceneCallback?.();
                _loadSceneCallback = null;
            });
        }
        return _loadSceneResult;
    },
    preloadScene: (
        name: string,
        onProgress?: (completed: number, total: number, item: any) => void,
        onLoaded?: (error: Error | null) => void,
    ): void => {
        _preloadSceneProgressCallback = onProgress;
        _preloadSceneCallback = onLoaded ?? null;
        // Auto-flush on next microtask
        Promise.resolve().then(() => {
            _preloadSceneCallback?.(null);
            _preloadSceneCallback = null;
        });
    },
};

// ─── Node mock ───────────────────────────────────────────

export class Node {
    name: string;
    parent: any = null;
    active = true;
    private _children: Node[] = [];

    constructor(name?: string) {
        this.name = name ?? '';
    }

    addChild(child: Node): void {
        child.parent = this;
        this._children.push(child);
    }

    removeFromParent(): void {
        this.parent = null;
    }

    destroy(): boolean {
        return true;
    }

    getChildByName(name: string): Node | null {
        return this._children.find((c) => c.name === name) ?? null;
    }

    addComponent<T>(_ctor: new (...args: any[]) => T): T {
        // Return a plain object that satisfies the component interface
        return {} as T;
    }

    setSiblingIndex(_index: number): void {}
}

// ─── Component stubs ─────────────────────────────────────

export class Component {
    node = new Node();
    enabled = true;
}

export class UITransform extends Component {
    width = 0;
    height = 0;
    setContentSize(_w: number, _h: number): void {}
    setAnchorPoint(_x: number, _y: number): void {}
}

export class UIOpacity extends Component {
    opacity = 255;
}

export class SpriteFrame {
    constructor() {}
}

export class Sprite extends Component {
    color: any = null;
    spriteFrame: any = null;
    type = 0;
    sizeMode = 0;

    static Type = { SIMPLE: 0, SLICED: 1, TILED: 2, FILLED: 3 };
    static SizeMode = { CUSTOM: 0, TRIMMED: 1, RAW: 2 };
}

export class Widget extends Component {
    isAlignTop = false;
    isAlignBottom = false;
    isAlignLeft = false;
    isAlignRight = false;
    top = 0;
    bottom = 0;
    left = 0;
    right = 0;
    alignMode = 0;

    static AlignMode = { ONCE: 0, ON_WINDOW_RESIZE: 1, ALWAYS: 2 };
}

export class BlockInputEvents extends Component {}

export class Color {
    r: number;
    g: number;
    b: number;
    a: number;
    constructor(r = 0, g = 0, b = 0, a = 255) {
        this.r = r;
        this.g = g;
        this.b = b;
        this.a = a;
    }
}

// ─── Tween mock (instant execution) ──────────────────────

class MockTween<T> {
    private _target: T;
    private _callbacks: (() => void)[] = [];

    constructor(target: T) {
        this._target = target;
    }

    to(duration: number, props: Record<string, any>, _opts?: any): MockTween<T> {
        // Apply props instantly
        for (const key of Object.keys(props)) {
            (this._target as any)[key] = props[key];
        }
        return this;
    }

    delay(_duration: number): MockTween<T> {
        return this;
    }

    call(callback: () => void): MockTween<T> {
        this._callbacks.push(callback);
        return this;
    }

    start(): MockTween<T> {
        // Execute all callbacks synchronously
        for (const cb of this._callbacks) {
            cb();
        }
        return this;
    }

    stop(): MockTween<T> {
        return this;
    }

    removeSelf(): MockTween<T> {
        return this;
    }
}

export function tween<T>(target: T): MockTween<T> {
    return new MockTween(target);
}

export const Tween = MockTween;

export const builtinResMgr = {
    get: <T>(_uuid: string): T => {
        return new SpriteFrame() as unknown as T;
    },
};
