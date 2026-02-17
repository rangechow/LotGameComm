/**
 * game-config 包入口
 *
 * 使用方式：
 *
 *   // 1. 启动时预加载所有配置（推荐）
 *   import { preloadAll } from '@rangechow/game-config';
 *   await preloadAll();                              // 同步预加载
 *   await preloadAll(true);                          // Worker 多线程预加载（大数据量时使用）
 *
 *   // 2. 使用配置（直接命中缓存，零延迟）
 *   import { useRandomValueConf } from '@rangechow/game-config';
 *   const conf = useRandomValueConf();
 *   conf.get(1001);                               // 按 id 查找单条
 *   conf.forEach((row, i) => console.log(row));   // 按 yaml 顺序遍历
 *   for (const row of conf) { ... }               // for...of 遍历
 *   conf.entries();                                // 获取有序数组副本
 *   conf.size;                                     // 条目总数
 */

export { loadConfig, reloadAll, preloadConfigs } from './config-loader.js';
export { buildTableMap } from './table-map.js';
export * from './generated/index.js';
