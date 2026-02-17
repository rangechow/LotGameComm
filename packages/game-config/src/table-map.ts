/**
 * table-map.ts
 * ConfigTableMap 构建器（纯函数，无 Node.js 依赖，浏览器/服务端通用）
 */
import type { ConfigTableMap } from './generated/types.js';

/**
 * 从 yaml 解析后的原始数据构建 ConfigTableMap
 * - 按 id 索引，通过 get(id) 查找
 * - 保持 yaml 中条目的原始顺序
 */
export function buildTableMap<T>(sheetName: string, data: (T & { id: number | string })[]): ConfigTableMap<T> {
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
