/**
 * gen-types.ts
 * 从 data/ 目录中的 proto 文件生成 TypeScript 类型定义和配置表注册代码
 *
 * 生成结果写入 src/generated/ 目录，供前后端使用
 *
 * 注意：此脚本通过正则解析 proto 文件，不依赖 protobufjs 运行时
 * 支持简单的 message 定义（适用于配置表的 proto）
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

const PKG_ROOT = path.resolve(import.meta.dirname, '..');
const DATA_DIR = path.join(PKG_ROOT, 'data');
const GENERATED_DIR = path.join(PKG_ROOT, 'src', 'generated');

/** Proto 字段类型到 TypeScript 类型的映射 */
const PROTO_TYPE_MAP: Record<string, string> = {
  double: 'number',
  float: 'number',
  int32: 'number',
  int64: 'number',
  uint32: 'number',
  uint64: 'number',
  sint32: 'number',
  sint64: 'number',
  fixed32: 'number',
  fixed64: 'number',
  sfixed32: 'number',
  sfixed64: 'number',
  bool: 'boolean',
  string: 'string',
  bytes: 'Uint8Array',
};

interface ProtoField {
  name: string;
  type: string;
  optional: boolean;
  repeated: boolean;
}

interface ProtoMessage {
  name: string;
  fields: ProtoField[];
}

/** 发现的配置信息（proto + yaml 配对） */
interface ConfigEntry {
  /** 配置路径，如 "random/value_conf" */
  configPath: string;
  /** proto 中解析出的 message 列表 */
  messages: ProtoMessage[];
}

/** 从 proto 文件文本中解析所有 message 定义 */
function parseProtoMessages(content: string): ProtoMessage[] {
  const messages: ProtoMessage[] = [];
  const msgRegex = /message\s+(\w+)\s*\{([^}]*)\}/g;
  let match: RegExpExecArray | null;

  while ((match = msgRegex.exec(content)) !== null) {
    const msgName = match[1];
    const body = match[2];
    const fields: ProtoField[] = [];

    const fieldRegex = /(?:(optional|repeated)\s+)?(\w+)\s+(\w+)\s*=\s*\d+\s*;/g;
    let fieldMatch: RegExpExecArray | null;

    while ((fieldMatch = fieldRegex.exec(body)) !== null) {
      fields.push({
        name: fieldMatch[3],
        type: fieldMatch[2],
        optional: fieldMatch[1] === 'optional',
        repeated: fieldMatch[1] === 'repeated',
      });
    }

    messages.push({ name: msgName, fields });
  }

  return messages;
}

/** 将 ProtoMessage 生成为 TS interface 代码 */
function generateInterface(msg: ProtoMessage): string {
  const lines: string[] = [];
  lines.push(`export interface ${msg.name} {`);

  for (const field of msg.fields) {
    let tsType = PROTO_TYPE_MAP[field.type] || field.type;
    if (field.repeated) {
      tsType = `${tsType}[]`;
    }
    const opt = field.optional && !field.repeated ? '?' : '';
    lines.push(`  ${field.name}${opt}: ${tsType};`);
  }

  lines.push('}');
  return lines.join('\n');
}

/** 递归收集所有配置条目（proto + 对应 yaml 配对） */
function collectConfigEntries(dir: string, prefix: string = ''): ConfigEntry[] {
  const entries: ConfigEntry[] = [];
  if (!fs.existsSync(dir)) return entries;

  const dirEntries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of dirEntries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const subPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      entries.push(...collectConfigEntries(fullPath, subPrefix));
    } else if (entry.name.endsWith('.proto')) {
      const baseName = entry.name.replace(/\.proto$/, '');
      const configPath = prefix ? `${prefix}/${baseName}` : baseName;
      const content = fs.readFileSync(fullPath, 'utf-8');
      const messages = parseProtoMessages(content);
      if (messages.length > 0) {
        entries.push({ configPath, messages });
      }
    }
  }
  return entries;
}

/** 将 snake_case 转为 PascalCase */
function toPascalCase(s: string): string {
  return s
    .split(/[_\-\/]/)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join('');
}

async function main() {
  console.log('[gen-types] 开始从 proto 文件生成 TS 类型...');

  if (fs.existsSync(GENERATED_DIR)) {
    fs.rmSync(GENERATED_DIR, { recursive: true });
  }
  fs.mkdirSync(GENERATED_DIR, { recursive: true });

  const configEntries = collectConfigEntries(DATA_DIR);
  if (configEntries.length === 0) {
    console.log('[gen-types] ⚠️ 未找到 proto 文件，请先执行 pnpm sync');
    return;
  }

  // ---- 生成 types.ts ----
  const allInterfaces: string[] = [];
  const allTypeNames: string[] = [];

  for (const entry of configEntries) {
    for (const msg of entry.messages) {
      allInterfaces.push(generateInterface(msg));
      allTypeNames.push(msg.name);
    }
  }

  const typesContent = [
    '/**',
    ' * 自动生成的配置类型定义',
    ' * 请勿手动修改，由 gen-types.ts 从 proto 文件自动生成',
    ' */',
    '',
    '/** 配置表映射：支持按 id 索引和按原始顺序遍历 */',
    'export interface ConfigTableMap<T> {',
    '  /** 配置表名 */',
    '  readonly sheetName: string;',
    '  /** 条目总数 */',
    '  readonly size: number;',
    '  /** 按 id 获取单条配置，找不到返回 undefined */',
    '  get(id: number | string): T | undefined;',
    '  /** 按 yaml 原始顺序遍历所有条目 */',
    '  forEach(callback: (entry: T, index: number) => void): void;',
    '  /** 按 yaml 原始顺序返回所有条目的数组副本 */',
    '  entries(): T[];',
    '  /** 支持 for...of 迭代 */',
    '  [Symbol.iterator](): Iterator<T>;',
    '}',
    '',
    ...allInterfaces,
    '',
  ].join('\n');

  fs.writeFileSync(path.join(GENERATED_DIR, 'types.ts'), typesContent, 'utf-8');
  console.log(`  生成: src/generated/types.ts (${allTypeNames.length} 个类型)`);

  // ---- 生成 configs.ts（配置表注册） ----
  const configLines: string[] = [
    '/**',
    ' * 自动生成的配置表注册',
    ' * 请勿手动修改，由 gen-types.ts 自动生成',
    ' */',
    "import { loadConfig, preloadConfigs } from '../config-loader.js';",
    "import type { ConfigTableMap } from './types.js';",
  ];

  // 收集需要导入的类型
  const importTypes: string[] = [];
  for (const entry of configEntries) {
    for (const msg of entry.messages) {
      importTypes.push(msg.name);
    }
  }
  if (importTypes.length > 0) {
    configLines.push(`import type { ${importTypes.join(', ')} } from './types.js';`);
  }
  configLines.push('');

  // 生成所有配置路径的注册列表
  const allConfigPaths = configEntries.map(e => `'${e.configPath}'`);
  configLines.push('/** 所有配置路径注册列表（自动生成） */');
  configLines.push(`export const ALL_CONFIG_NAMES: readonly string[] = [${allConfigPaths.join(', ')}];`);
  configLines.push('');

  // 生成预加载函数
  configLines.push('/**');
  configLines.push(' * 预加载所有配置表到缓存');
  configLines.push(' * 应在服务启动时调用，避免运行时首次加载延迟');
  configLines.push(' * @param useWorker - 是否使用 Worker 多线程加载（默认 false，为未来大数据量预留）');
  configLines.push(' */');
  configLines.push('export async function preloadAll(useWorker = false): Promise<void> {');
  configLines.push('  return preloadConfigs(ALL_CONFIG_NAMES, useWorker);');
  configLines.push('}');
  configLines.push('');

  // 为每个配置条目生成加载函数
  for (const entry of configEntries) {
    // 每个 proto 取第一个 message 作为数据行类型
    const primaryMsg = entry.messages[0];
    const funcName = `use${toPascalCase(entry.configPath)}`;

    configLines.push(`/** 加载配置：${entry.configPath}.yaml → ConfigTableMap<${primaryMsg.name}> */`);
    configLines.push(`export function ${funcName}(): ConfigTableMap<${primaryMsg.name}> {`);
    configLines.push(`  return loadConfig<${primaryMsg.name}>('${entry.configPath}');`);
    configLines.push('}');
    configLines.push('');
  }

  fs.writeFileSync(path.join(GENERATED_DIR, 'configs.ts'), configLines.join('\n'), 'utf-8');
  console.log(`  生成: src/generated/configs.ts (${configEntries.length} 个配置表)`);

  // ---- 生成 data-bundle.ts（将 yaml 数据内联，供浏览器端使用） ----
  const { parse: parseYaml } = await import('yaml');
  const dataBundleLines: string[] = [
    '/**',
    ' * 自动生成的配置数据包（内联 yaml 数据）',
    ' * 请勿手动修改，由 gen-types.ts 自动生成',
    ' *',
    ' * 供浏览器端使用，避免运行时读取文件系统',
    ' */',
    '',
    '/** 所有配置的内联数据 */',
    'export const CONFIG_DATA: Record<string, { sheet_name: string; data: any[] }> = {',
  ];

  for (const entry of configEntries) {
    const yamlPath = path.join(DATA_DIR, `${entry.configPath}.yaml`);
    if (fs.existsSync(yamlPath)) {
      const raw = fs.readFileSync(yamlPath, 'utf-8');
      const parsed = parseYaml(raw);
      dataBundleLines.push(`  '${entry.configPath}': ${JSON.stringify(parsed)},`);
    }
  }

  dataBundleLines.push('};');
  dataBundleLines.push('');

  fs.writeFileSync(path.join(GENERATED_DIR, 'data-bundle.ts'), dataBundleLines.join('\n'), 'utf-8');
  console.log(`  生成: src/generated/data-bundle.ts (${configEntries.length} 个配置数据)`);

  // ---- 生成 browser-configs.ts（浏览器端配置加载函数） ----
  const browserLines: string[] = [
    '/**',
    ' * 自动生成的浏览器端配置加载函数',
    ' * 请勿手动修改，由 gen-types.ts 自动生成',
    ' *',
    ' * 从内联数据构建 ConfigTableMap，不依赖 Node.js API',
    ' */',
    "import { buildTableMap } from '../table-map.js';",
    "import type { ConfigTableMap } from './types.js';",
    "import { CONFIG_DATA } from './data-bundle.js';",
  ];

  if (importTypes.length > 0) {
    browserLines.push(`import type { ${importTypes.join(', ')} } from './types.js';`);
  }
  browserLines.push('');

  // 浏览器端缓存
  browserLines.push('/** 浏览器端配置缓存 */');
  browserLines.push('const cache = new Map<string, unknown>();');
  browserLines.push('');

  // 浏览器端 loadConfig
  browserLines.push('/** 从内联数据加载配置（带缓存） */');
  browserLines.push('function loadConfigBrowser<T>(configName: string): ConfigTableMap<T> {');
  browserLines.push('  if (cache.has(configName)) {');
  browserLines.push('    return cache.get(configName) as ConfigTableMap<T>;');
  browserLines.push('  }');
  browserLines.push('  const raw = CONFIG_DATA[configName];');
  browserLines.push('  if (!raw) {');
  browserLines.push('    throw new Error(`[game-config] 配置不存在: ${configName}`);');
  browserLines.push('  }');
  browserLines.push('  const tableMap = buildTableMap<T>(raw.sheet_name, raw.data);');
  browserLines.push('  cache.set(configName, tableMap);');
  browserLines.push('  return tableMap;');
  browserLines.push('}');
  browserLines.push('');

  // 浏览器端 preloadAll（同步）
  browserLines.push('/**');
  browserLines.push(' * 预加载所有配置到缓存（同步，从内联数据构建）');
  browserLines.push(' * 在游戏启动时调用');
  browserLines.push(' */');
  browserLines.push('export function preloadAll(): void {');
  browserLines.push('  const start = Date.now();');
  browserLines.push('  for (const name of Object.keys(CONFIG_DATA)) {');
  browserLines.push('    loadConfigBrowser(name);');
  browserLines.push('  }');
  browserLines.push("  console.log(`[game-config] 浏览器端预加载完成: ${Object.keys(CONFIG_DATA).length} 个配置表, 耗时 ${Date.now() - start}ms`);");
  browserLines.push('}');
  browserLines.push('');

  // 浏览器端 reloadAll
  browserLines.push('/** 清除浏览器端缓存 */');
  browserLines.push('export function reloadAll(): void {');
  browserLines.push('  cache.clear();');
  browserLines.push('}');
  browserLines.push('');

  // 为每个配置条目生成浏览器端加载函数
  for (const entry of configEntries) {
    const primaryMsg = entry.messages[0];
    const funcName = `use${toPascalCase(entry.configPath)}`;

    browserLines.push(`/** 加载配置：${entry.configPath} → ConfigTableMap<${primaryMsg.name}>（浏览器端） */`);
    browserLines.push(`export function ${funcName}(): ConfigTableMap<${primaryMsg.name}> {`);
    browserLines.push(`  return loadConfigBrowser<${primaryMsg.name}>('${entry.configPath}');`);
    browserLines.push('}');
    browserLines.push('');
  }

  fs.writeFileSync(path.join(GENERATED_DIR, 'browser-configs.ts'), browserLines.join('\n'), 'utf-8');
  console.log(`  生成: src/generated/browser-configs.ts (${configEntries.length} 个浏览器端配置加载函数)`);

  // ---- 生成 index.ts ----
  const indexContent = [
    '/**',
    ' * 自动生成的导出文件',
    ' * 请勿手动修改',
    ' */',
    "export * from './types.js';",
    "export * from './configs.js';",
    '',
  ].join('\n');

  fs.writeFileSync(path.join(GENERATED_DIR, 'index.ts'), indexContent, 'utf-8');

  console.log('[gen-types] ✅ 类型生成完成');
}

main();