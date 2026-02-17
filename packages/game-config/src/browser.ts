/**
 * game-config 浏览器入口
 *
 * 不依赖 Node.js API（fs / path / worker_threads），适用于 Cocos Creator 等浏览器环境。
 *
 * 使用方式：
 *
 *   import { preloadAll, useRandomValueConf } from '@rangechow/game-config/browser';
 *
 *   // 启动时预加载（同步，从内联数据构建）
 *   preloadAll();
 *
 *   // 使用配置
 *   const conf = useRandomValueConf();
 *   conf.get(1001);
 */

export { buildTableMap } from './table-map.js';
export * from './generated/types.js';
export * from './generated/browser-configs.js';
