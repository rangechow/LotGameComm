import { describe, it, expect, vi, beforeEach } from 'vitest';

// 'cc' module is aliased to ./cc-mock.ts via vitest.config.ts resolve.alias
import { SceneManager } from '../scene-manager.js';
import {
    Node,
    __setLoadSceneResult,
    __setCurrentScene,
} from './cc-mock.js';

/**
 * Reset SceneManager static state between tests.
 * Since SceneManager is a static class, we use its public API to reset.
 */
function resetSceneManager(): void {
    // Reset _currentScene via init
    SceneManager.init('');
    // Reset _sceneData by consuming it
    SceneManager.getData();
    // _switching resets in finally{} — if a test leaves it true, we need
    // to force it. Access via bracket notation as escape hatch.
    (SceneManager as any)._switching = false;
}

describe('SceneManager', () => {
    beforeEach(() => {
        resetSceneManager();
        __setLoadSceneResult(true);
        __setCurrentScene(null);
    });

    // ─── init ────────────────────────────────────────────

    describe('init()', () => {
        it('should set currentScene from explicit argument', () => {
            SceneManager.init('Login');
            expect(SceneManager.currentScene).toBe('Login');
        });

        it('should read scene name from director.getScene() when no argument', () => {
            const mockScene = new Node('TestScene');
            __setCurrentScene(mockScene);

            SceneManager.init();
            expect(SceneManager.currentScene).toBe('TestScene');
        });

        it('should default to empty string when director.getScene() returns null', () => {
            __setCurrentScene(null);
            SceneManager.init();
            expect(SceneManager.currentScene).toBe('');
        });
    });

    // ─── getData / peekData ──────────────────────────────

    describe('getData()', () => {
        it('should return null when no data was set', () => {
            expect(SceneManager.getData()).toBeNull();
        });

        it('should return passed data after successful loadScene', async () => {
            const data = { userId: 123, token: 'abc' };
            await SceneManager.loadScene('ClickDemo', data);
            expect(SceneManager.getData()).toEqual(data);
        });

        it('should consume data on first call (returns null on second call)', async () => {
            await SceneManager.loadScene('ClickDemo', { key: 'value' });
            SceneManager.getData(); // consume
            expect(SceneManager.getData()).toBeNull();
        });

        it('should return null data when loadScene is called with null data', async () => {
            await SceneManager.loadScene('ClickDemo', null);
            expect(SceneManager.getData()).toBeNull();
        });
    });

    describe('peekData()', () => {
        it('should return data without consuming it', async () => {
            const data = { foo: 'bar' };
            await SceneManager.loadScene('ClickDemo', data);

            expect(SceneManager.peekData()).toEqual(data);
            expect(SceneManager.peekData()).toEqual(data); // still there
            expect(SceneManager.getData()).toEqual(data);  // now consumed
            expect(SceneManager.peekData()).toBeNull();     // gone
        });
    });

    // ─── loadScene ───────────────────────────────────────

    describe('loadScene()', () => {
        it('should update currentScene on success', async () => {
            await SceneManager.loadScene('ClickDemo');
            expect(SceneManager.currentScene).toBe('ClickDemo');
        });

        it('should reset isSwitching to false after completion', async () => {
            await SceneManager.loadScene('ClickDemo');
            expect(SceneManager.isSwitching).toBe(false);
        });

        it('should reject when director.loadScene returns false', async () => {
            __setLoadSceneResult(false);
            await expect(SceneManager.loadScene('NonExistent')).rejects.toThrow(
                'Failed to load scene "NonExistent"',
            );
        });

        it('should reset isSwitching to false even on failure', async () => {
            __setLoadSceneResult(false);
            await SceneManager.loadScene('NonExistent').catch(() => {});
            expect(SceneManager.isSwitching).toBe(false);
        });

        it('should not update currentScene on failure', async () => {
            SceneManager.init('Login');
            __setLoadSceneResult(false);
            await SceneManager.loadScene('NonExistent').catch(() => {});
            expect(SceneManager.currentScene).toBe('Login');
        });
    });

    // ─── Anti-reentry ────────────────────────────────────

    describe('anti-reentry', () => {
        it('should ignore concurrent loadScene calls', async () => {
            const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

            // Start first load
            const p1 = SceneManager.loadScene('Scene1');

            // While first is in progress, try second
            const p2 = SceneManager.loadScene('Scene2');

            await Promise.all([p1, p2]);

            expect(SceneManager.currentScene).toBe('Scene1');
            expect(warnSpy).toHaveBeenCalledWith(
                expect.stringContaining('Already switching scene'),
            );

            warnSpy.mockRestore();
        });
    });

    // ─── M1: sceneData not polluted on failure ───────────

    describe('sceneData on failure (M1 fix)', () => {
        it('should not set sceneData when loadScene fails', async () => {
            // Set some pre-existing data
            await SceneManager.loadScene('Login', { old: 'data' });
            SceneManager.getData(); // consume

            // Now fail a loadScene with new data
            __setLoadSceneResult(false);
            await SceneManager.loadScene('Bad', { new: 'data' }).catch(() => {});

            // Data should still be null, not polluted with { new: 'data' }
            expect(SceneManager.getData()).toBeNull();
        });
    });

    // ─── preloadScene ────────────────────────────────────

    describe('preloadScene()', () => {
        it('should resolve on success', async () => {
            await expect(SceneManager.preloadScene('ClickDemo')).resolves.toBeUndefined();
        });

        it('should not change currentScene', async () => {
            SceneManager.init('Login');
            await SceneManager.preloadScene('ClickDemo');
            expect(SceneManager.currentScene).toBe('Login');
        });
    });
});
