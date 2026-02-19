import type { MigrationDef } from './types.js';

/**
 * 版本迁移管理器
 * 维护 key → 迁移函数链的映射，支持链式迁移
 */
export class VersioningManager {
  /** key → 按 fromVersion 排序的迁移函数列表 */
  private migrations = new Map<string, MigrationDef[]>();

  /**
   * 注册迁移函数
   * @throws 如果 toVersion !== fromVersion + 1
   */
  registerMigration(key: string, migration: MigrationDef): void {
    if (migration.toVersion !== migration.fromVersion + 1) {
      throw new Error(
        `Migration for "${key}" must be sequential: toVersion (${migration.toVersion}) must equal fromVersion (${migration.fromVersion}) + 1`
      );
    }

    let list = this.migrations.get(key);
    if (!list) {
      list = [];
      this.migrations.set(key, list);
    }

    // 检查是否已注册相同 fromVersion 的迁移
    const existing = list.find((m) => m.fromVersion === migration.fromVersion);
    if (existing) {
      throw new Error(
        `Migration for "${key}" from version ${migration.fromVersion} is already registered`
      );
    }

    list.push(migration);
    // 按 fromVersion 排序以便链式执行
    list.sort((a, b) => a.fromVersion - b.fromVersion);
  }

  /**
   * 获取指定 key 的最高目标版本号
   * 无注册迁移时返回 -1
   */
  getTargetVersion(key: string): number {
    const list = this.migrations.get(key);
    if (!list || list.length === 0) {
      return -1;
    }
    return list[list.length - 1].toVersion;
  }

  /**
   * 检查指定 key 是否注册了迁移函数
   */
  hasMigrations(key: string): boolean {
    const list = this.migrations.get(key);
    return list !== undefined && list.length > 0;
  }

  /**
   * 执行链式迁移
   * @returns 迁移后的数据，失败返回 null
   */
  migrate(key: string, data: unknown, currentVersion: number): { data: unknown; version: number } | null {
    const list = this.migrations.get(key);
    if (!list || list.length === 0) {
      return null;
    }

    const targetVersion = this.getTargetVersion(key);
    if (currentVersion >= targetVersion) {
      return null; // 无需迁移
    }

    let migratedData = data;
    let version = currentVersion;

    while (version < targetVersion) {
      const migration = list.find((m) => m.fromVersion === version);
      if (!migration) {
        // 迁移链断裂
        return null;
      }

      try {
        migratedData = migration.migrate(migratedData);
        version = migration.toVersion;
      } catch {
        // 迁移函数执行失败
        return null;
      }
    }

    return { data: migratedData, version };
  }
}
