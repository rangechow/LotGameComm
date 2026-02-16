/**
 * config-loader.ts
 * 配置加载器：运行时从 yaml 文件加载配置数据
 *
 * 设计说明：
 * - 直接使用 yaml 文件作为数据源
 * - 支持预加载（preloadConfigs），避免运行时首次访问延迟
 * - 支持 Worker 多线程预加载，为大数据量场景预留
 * - 编辑器可直接修改 yaml，通过 `pnpm sync:back` 拷回源目录提交
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { ConfigTableMap } from './generated/types.js';

// ============ data 目录解析 ============

let _dataDirCache: string | null = null;

/** 获取 data/ 目录的绝对路径（带缓存） */
function getDataDir(): string {
  if (_dataDirCache) return _dataDirCache;

  let dir = __dirname;
  while (dir !== path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'package.json'))) {
      _dataDirCache = path.join(dir, 'data');
      return _dataDirCache;
    }
    dir = path.dirname(dir);
  }
  throw new Error('[game-config] 找不到 data/ 目录');
}

// ============ 缓存 ============

const cache = new Map<string, unknown>();

// ============ 核心加载 ============

/**
 * 加载指定配置的 yaml 数据（带缓存）
 * @param configName - 如 "random/value_conf"，对应 data/random/value_conf.yaml
 */
export function loadConfig<T = unknown>(configName: string): ConfigTableMap<T> {
  if (cache.has(configName)) {
    return cache.get(configName) as ConfigTableMap<T>;
  }

  const yamlPath = path.join(getDataDir(), `${configName}.yaml`);
  if (!fs.existsSync(yamlPath)) {
    throw new Error(`[game-config] 配置文件不存在: ${configName}.yaml`);
  }

  const raw = parseYaml(fs.readFileSync(yamlPath, 'utf-8')) as {
    sheet_name: string;
    data: (T & { id: number | string })[];
  };

  const tableMap = buildTableMap<T>(raw.sheet_name, raw.data);
  cache.set(configName, tableMap);
  return tableMap;
}

/**
 * 从已解析的原始数据直接构建 ConfigTableMap 并写入缓存
 * 用于 Worker 多线程预加载场景，避免重复读取文件
 */
function cacheFromRaw<T>(configName: string, raw: { sheet_name: string; data: (T & { id: number | string })[] }): void {
  if (cache.has(configName)) return;
  const tableMap = buildTableMap<T>(raw.sheet_name, raw.data);
  cache.set(configName, tableMap);
}

// ============ TableMap 构建 ============

/**
 * 从 yaml 解析后的原始数据构建 ConfigTableMap
 * - 按 id 索引，通过 get(id) 查找
 * - 保持 yaml 中条目的原始顺序
 */
function buildTableMap<T>(sheetName: string, data: (T & { id: number | string })[]): ConfigTableMap<T> {
  const idMap = new Map<number | string, T>();
  const orderedEntries: T[] = [];

  for (const item of data) {
    orderedEntries.push(item);
    if (item.id !== undefined) {
      idMap.set(item.id, item);
    }
  }

  return {
    sheetName,
    size: orderedEntries.length,

    get(id: number | string): T | undefined {
      return idMap.get(id);
    },

    forEach(callback: (entry: T, index: number) => void): void {
      orderedEntries.forEach(callback);
    },

    entries(): T[] {
      return [...orderedEntries];
    },

    [Symbol.iterator](): Iterator<T> {
      let index = 0;
      return {
        next(): IteratorResult<T> {
          if (index < orderedEntries.length) {
            return { value: orderedEntries[index++], done: false };
          }
          return { value: undefined as any, done: true };
        },
      };
    },
  };
}

// ============ 缓存管理 ============

/** 清除所有缓存，下次 loadConfig 会重新读取文件 */
export function reloadAll(): void {
  cache.clear();
}

// ============ 预加载 ============

/**
 * 预加载指定的配置列表到缓存
 * 应在服务/游戏启动时调用，避免运行时首次访问的阻塞延迟
 *
 * @param configNames - 要预加载的配置路径列表
 * @param useWorker - 是否使用 Worker 多线程加载（默认 false）
 *                    当配置数量多、单文件较大时，可开启多线程并行解析
 */
export async function preloadConfigs(configNames: readonly string[], useWorker = false): Promise<void> {
  if (useWorker) {
    await preloadWithWorkers(configNames);
  } else {
    preloadSync(configNames);
  }
}

/** 同步预加载：依次加载所有配置到缓存 */
function preloadSync(configNames: readonly string[]): void {
  const start = Date.now();
  for (const name of configNames) {
    loadConfig(name);
  }
  console.log(`[game-config] 预加载完成: ${configNames.length} 个配置表, 耗时 ${Date.now() - start}ms`);
}

/**
 * Worker 多线程预加载
 * 使用 worker_threads 在多个线程中并行读取 + 解析 yaml 文件
 * 解析结果传回主线程后直接构建 TableMap 写入缓存
 *
 * 保证：await 返回时，所有请求的配置都已加载到缓存中
 */
async function preloadWithWorkers(configNames: readonly string[]): Promise<void> {
  const start = Date.now();

  // 动态导入 worker_threads，仅在 Node.js 环境下可用
  let workerThreads: typeof import('worker_threads');
  try {
    workerThreads = await import('worker_threads');
  } catch {
    console.warn('[game-config] Worker 不可用（非 Node.js 环境），回退到同步加载');
    preloadSync(configNames);
    return;
  }

  const dataDir = getDataDir();
  const { Worker } = workerThreads;

  // 确定并发数：CPU 核心数和配置数取较小值，上限 4
  const os = await import('node:os');
  const concurrency = Math.min(os.cpus().length, configNames.length, 4);

  // 将配置按轮询分组分配给各个 Worker
  const chunks: string[][] = Array.from({ length: concurrency }, () => []);
  configNames.forEach((name, i) => {
    chunks[i % concurrency].push(name);
  });

  // Worker 内联脚本：在子线程中读取 + 解析 yaml
  const workerScript = `
    const { parentPort, workerData } = require('worker_threads');
    const fs = require('fs');
    const path = require('path');
    const { parse } = require('yaml');

    const { configNames, dataDir } = workerData;
    const results = {};

    for (const name of configNames) {
      const yamlPath = path.join(dataDir, name + '.yaml');
      if (fs.existsSync(yamlPath)) {
        const raw = fs.readFileSync(yamlPath, 'utf-8');
        results[name] = parse(raw);
      }
    }

    parentPort.postMessage(results);
  `;

  // 并行运行所有 Worker，等待消息接收 + 线程退出都完成
  const workerResults = await Promise.all(
    chunks.filter(c => c.length > 0).map(chunk => {
      return new Promise<Record<string, { sheet_name: string; data: { id: number | string }[] }>>((resolve, reject) => {
        const worker = new Worker(workerScript, {
          eval: true,
          workerData: { configNames: chunk, dataDir },
        });

        let result: Record<string, { sheet_name: string; data: { id: number | string }[] }> | null = null;

        worker.on('message', (msg) => {
          result = msg;
        });

        worker.on('error', (err) => {
          reject(new Error(`[game-config] Worker 加载失败: ${err.message}`));
        });

        // 等待 Worker 线程完全退出后才 resolve，确保资源释放
        worker.on('exit', (code) => {
          if (code !== 0 && !result) {
            reject(new Error(`[game-config] Worker 异常退出, code=${code}`));
          } else {
            resolve(result || {});
          }
        });
      });
    })
  );

  // 将 Worker 解析好的结果直接构建 TableMap 并写入缓存
  for (const result of workerResults) {
    for (const [name, rawData] of Object.entries(result)) {
      cacheFromRaw(name, rawData);
    }
  }

  // 校验：确保所有请求的配置都已加载到缓存
  // 如果 Worker 中有遗漏（文件缺失、解析失败等），在主线程兜底加载
  const missing = configNames.filter(name => !cache.has(name));
  if (missing.length > 0) {
    console.warn(`[game-config] Worker 未加载 ${missing.length} 个配置，主线程兜底加载: ${missing.join(', ')}`);
    for (const name of missing) {
      try {
        loadConfig(name);
      } catch (err) {
        console.error(`[game-config] 兜底加载失败: ${name}`, err);
      }
    }
  }

  console.log(`[game-config] 多线程预加载完成: ${configNames.length} 个配置表, ${concurrency} 个 Worker, 耗时 ${Date.now() - start}ms`);
}
