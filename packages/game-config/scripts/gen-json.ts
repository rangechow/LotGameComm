/**
 * gen-json.ts
 * 将 data/ 目录下的 yaml 配置文件转换为 JSON 格式，输出到指定目标目录
 *
 * 用于 Cocos Creator Asset Bundle 方案：配置数据以 JSON 文件形式存入 Bundle
 *
 * 用法：
 *   pnpm gen:json --out <target-dir>
 *
 * 示例：
 *   pnpm gen:json --out ../../NetDemo/assets/bundles/config-bundle
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';

const PKG_ROOT = path.resolve(import.meta.dirname, '..');
const DATA_DIR = path.join(PKG_ROOT, 'data');

/** 解析命令行参数获取输出目录 */
function getOutputDir(): string {
  const args = process.argv.slice(2);
  const outIndex = args.indexOf('--out');
  if (outIndex === -1 || outIndex + 1 >= args.length) {
    console.error('用法: pnpm gen:json --out <target-dir>');
    process.exit(1);
  }
  return path.resolve(args[outIndex + 1]);
}

/** 递归收集 data/ 目录下所有 yaml 文件路径（相对路径） */
function collectYamlFiles(dir: string, prefix: string = ''): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const subPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      results.push(...collectYamlFiles(fullPath, subPrefix));
    } else if (entry.name.endsWith('.yaml')) {
      const baseName = entry.name.replace(/\.yaml$/, '');
      const configPath = prefix ? `${prefix}/${baseName}` : baseName;
      results.push(configPath);
    }
  }
  return results;
}

function main() {
  const outputDir = getOutputDir();
  console.log(`[gen-json] 源目录: ${DATA_DIR}`);
  console.log(`[gen-json] 输出目录: ${outputDir}`);

  const configPaths = collectYamlFiles(DATA_DIR);
  if (configPaths.length === 0) {
    console.log('[gen-json] 未找到 yaml 配置文件');
    return;
  }

  let count = 0;
  for (const configPath of configPaths) {
    const yamlPath = path.join(DATA_DIR, `${configPath}.yaml`);
    const jsonPath = path.join(outputDir, `${configPath}.json`);

    // 确保输出子目录存在
    const jsonDir = path.dirname(jsonPath);
    if (!fs.existsSync(jsonDir)) {
      fs.mkdirSync(jsonDir, { recursive: true });
    }

    // 读取 yaml → 解析 → 写入 JSON
    const raw = fs.readFileSync(yamlPath, 'utf-8');
    const parsed = parseYaml(raw);
    fs.writeFileSync(jsonPath, JSON.stringify(parsed, null, 2), 'utf-8');

    console.log(`  ${configPath}.yaml → ${configPath}.json`);
    count++;
  }

  console.log(`[gen-json] 完成: ${count} 个配置文件已转换为 JSON`);
}

main();
