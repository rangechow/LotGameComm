import { Prefab, instantiate, assetManager } from 'cc';
import type { Node } from 'cc';
import type { IPrefabLoader } from './types.js';

/**
 * 默认 Prefab 加载器
 *
 * 使用 Cocos Creator 的 assetManager 加载 Bundle 和 Prefab。
 * 缓存已加载的 Prefab 引用，支持按路径释放。
 */
export class DefaultPrefabLoader implements IPrefabLoader {

    /** 缓存: "bundle:prefab" → Prefab 资产 */
    private prefabCache: Map<string, Prefab> = new Map();

    private cacheKey(bundle: string, prefab: string): string {
        return `${bundle}:${prefab}`;
    }

    loadAndInstantiate(bundle: string, prefab: string): Promise<Node> {
        return new Promise<Node>((resolve, reject) => {
            const loadPrefab = (b: assetManager.Bundle) => {
                const key = this.cacheKey(bundle, prefab);
                const cached = this.prefabCache.get(key);
                if (cached) {
                    resolve(instantiate(cached));
                    return;
                }

                b.load(prefab, Prefab, (err: Error | null, asset: Prefab) => {
                    if (err) {
                        reject(new Error(`加载 Prefab "${prefab}" 失败: ${err.message}`));
                        return;
                    }
                    // 缓存 Prefab 引用
                    this.prefabCache.set(key, asset);
                    resolve(instantiate(asset));
                });
            };

            const cachedBundle = assetManager.getBundle(bundle);
            if (cachedBundle) {
                loadPrefab(cachedBundle);
                return;
            }

            assetManager.loadBundle(bundle, (err: Error | null, b: assetManager.Bundle) => {
                if (err) {
                    reject(new Error(`加载 Bundle "${bundle}" 失败: ${err.message}`));
                    return;
                }
                loadPrefab(b);
            });
        });
    }

    release(bundle: string, prefab: string): void {
        const key = this.cacheKey(bundle, prefab);
        this.prefabCache.delete(key);
        // Note: Cocos 引擎侧的 decRef/release 需要根据项目实际资源管理策略决定
        // 这里仅移除本地缓存引用，让 GC 可以回收
    }

    /** 释放所有缓存 */
    releaseAll(): void {
        this.prefabCache.clear();
    }
}
