/**
 * sync-config.ts
 * 同步脚本：在 config 源目录和 game-config 包的 data/ 目录之间同步 proto 和 yaml 文件
 *
 * 用法：
 *   pnpm sync          -- 从源目录拷贝 proto + yaml 到 data/
 *   pnpm sync:back     -- 从 data/ 拷贝 yaml 回源目录（提交到仓库）
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';

const PKG_ROOT = path.resolve(import.meta.dirname, '..');
const CONFIG_PATH = path.join(PKG_ROOT, 'config.yaml');
const DATA_DIR = path.join(PKG_ROOT, 'data');

/** 读取 config.yaml 中的 sourceDir 配置 */
function getSourceDir(): string {
  const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
  const cfg = parseYaml(raw) as { sourceDir: string };
  if (!cfg.sourceDir) {
    throw new Error('config.yaml 中未配置 sourceDir');
  }
  return path.resolve(PKG_ROOT, cfg.sourceDir);
}

/** 递归拷贝指定扩展名的文件，保持子目录结构 */
function copyFiles(srcDir: string, destDir: string, extensions: string[]): void {
  if (!fs.existsSync(srcDir)) {
    throw new Error(`源目录不存在: ${srcDir}`);
  }

  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    if (entry.isDirectory()) {
      copyFiles(srcPath, destPath, extensions);
    } else if (extensions.some(ext => entry.name.endsWith(ext))) {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.copyFileSync(srcPath, destPath);
      console.log(`  复制: ${path.relative(PKG_ROOT, destPath)}`);
    }
  }
}

/** 正向同步：从 config 源目录 → data/ */
function syncForward(): void {
  const sourceDir = getSourceDir();
  console.log(`[sync] 源目录: ${sourceDir}`);
  console.log(`[sync] 目标目录: ${DATA_DIR}`);

  // 清空已有 data/ 目录
  if (fs.existsSync(DATA_DIR)) {
    fs.rmSync(DATA_DIR, { recursive: true });
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });

  copyFiles(sourceDir, DATA_DIR, ['.proto', '.yaml']);
  console.log('[sync] ✅ 同步完成（config → data/）');
}

/** 反向同步：从 data/ → config 源目录（只拷贝 yaml） */
function syncBack(): void {
  const sourceDir = getSourceDir();
  console.log(`[sync:back] 源目录: ${DATA_DIR}`);
  console.log(`[sync:back] 目标目录: ${sourceDir}`);

  if (!fs.existsSync(DATA_DIR)) {
    throw new Error(`data/ 目录不存在，请先执行 pnpm sync`);
  }

  copyFiles(DATA_DIR, sourceDir, ['.yaml']);
  console.log('[sync:back] ✅ 同步完成（data/ → config），可以提交到仓库');
}

// 主入口
const isBack = process.argv.includes('--back');
if (isBack) {
  syncBack();
} else {
  syncForward();
}
