#!/usr/bin/env node

/**
 * Proto Protocol Scanner — uint32 encoding
 *
 * Scans proto files, extracts message definitions, and generates:
 *   1. src/msg-types.ts   — WsMsgCmd constant object
 *   2. src/msg-cmd-map.ts — msgCmd → messageName mapping
 *   3. src/msg-schema-map.ts — messageName → protobuf-es Schema mapping
 *
 * uint32 layout: 0xSSTPNNNN
 *   SS   = Service ID      (--serviceId, default 0x01)
 *   T    = Protocol Type   (--protocolType, default 1)
 *   P    = Reserved (0)
 *   NNNN = Auto-increment sequence
 *
 * Usage:
 *   node scripts/scan-proto.ts [options]
 *
 * Options:
 *   --gameId <id>            Game ID (default: netdemo)
 *   --proto <path>           Path to proto file
 *   --output <path>          Output file path for msg-types.ts (default: src/msg-types.ts)
 *   --serviceId <hex>        Service ID in hex (default: 0x01)
 *   --protocolType <0|1>     Protocol type (default: 1)
 *   --dry-run                Print changes without writing file
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ScanOptions {
  gameId: string;
  protoPath: string;
  outputPath: string;
  mapOutputPath: string;
  schemaMapOutputPath: string;
  serviceId: number;
  protocolType: number;
  dryRun: boolean;
}

function parseArgs(args: string[]): ScanOptions {
  const defaultOutput = path.resolve(__dirname, '../src/msg-types.ts');
  const options: ScanOptions = {
    gameId: 'netdemo',
    protoPath: path.resolve(__dirname, '../proto/apps/netdemo/client-server/messages.proto'),
    outputPath: defaultOutput,
    mapOutputPath: path.resolve(__dirname, '../src/msg-cmd-map.ts'),
    schemaMapOutputPath: path.resolve(__dirname, '../src/msg-schema-map.ts'),
    serviceId: 0x01,
    protocolType: 1,
    dryRun: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--gameId':
        options.gameId = args[++i];
        break;
      case '--proto':
        options.protoPath = path.resolve(args[++i]);
        break;
      case '--output':
        options.outputPath = path.resolve(args[++i]);
        options.mapOutputPath = path.resolve(path.dirname(options.outputPath), 'msg-cmd-map.ts');
        options.schemaMapOutputPath = path.resolve(path.dirname(options.outputPath), 'msg-schema-map.ts');
        break;
      case '--serviceId':
        options.serviceId = parseInt(args[++i], 16);
        break;
      case '--protocolType':
        options.protocolType = parseInt(args[++i], 10);
        break;
      case '--dry-run':
        options.dryRun = true;
        break;
      case '--help':
      case '-h':
        printHelp();
        process.exit(0);
        break;
      default:
        if (arg.startsWith('-')) {
          console.error(`Unknown option: ${arg}`);
          process.exit(1);
        }
    }
  }

  return options;
}

function printHelp(): void {
  console.log(`
Protobuf Protocol Scanner (uint32 encoding)

Usage: node scan-proto.ts [options]

Options:
  --gameId <id>            Game ID (default: netdemo)
  --proto <path>           Path to proto file
  --output <path>          Output file path (default: src/msg-types.ts)
  --serviceId <hex>        Service ID in hex, e.g. 01 (default: 01)
  --protocolType <0|1>     Protocol type (default: 1)
  --dry-run                Print changes without writing file
  --help, -h               Show this help message

Example:
  node scan-proto.ts --serviceId 01 --protocolType 1 --dry-run
  node scan-proto.ts --output ./src/msg-types.ts
`);
}

/**
 * 使用正则表达式从 .proto 文件中提取所有 message 名称
 */
function parseProtoFile(protoPath: string): string[] {
  if (!fs.existsSync(protoPath)) {
    throw new Error(`Proto file not found: ${protoPath}`);
  }

  const content = fs.readFileSync(protoPath, 'utf-8');

  // 匹配顶层 message 定义: message MessageName {
  const messageRegex = /^\s*message\s+(\w+)\s*\{/gm;
  const messages: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = messageRegex.exec(content)) !== null) {
    messages.push(match[1]);
  }

  return messages.sort();
}

/**
 * Convert PascalCase message name to UPPER_SNAKE_CASE key
 */
function messageNameToWsKey(messageName: string): string {
  return messageName
    .replace(/Request$/, 'REQ')
    .replace(/Response$/, 'RESP')
    .replace(/Notification$/, 'NOTIFICATION')
    .replace(/Event$/, 'EVENT')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .toUpperCase();
}

/**
 * Format a number as 8-digit zero-padded hex
 */
function formatHex(value: number): string {
  return '0x' + (value >>> 0).toString(16).padStart(8, '0');
}

/**
 * Generate msg-types.ts content
 */
function generateMsgTypesFile(bindings: Array<{key: string; value: number; messageName: string}>): string {
  const entries = bindings.map(b => {
    return `  ${b.key.padEnd(28)}: ${formatHex(b.value)},  // ${b.messageName}`;
  }).join('\n');

  return `// Auto-generated by protocol scanner
// Do NOT edit manually - run: node scripts/scan-proto.ts
// 客户端 <-> 服务端 共享的 WS 命令码 (uint32)
// Layout: 0xSSTPNNNN  (SS=ServiceId, T=ProtocolType, P=Reserved, NNNN=Sequence)

export const WsMsgCmd = {
${entries}
} as const;

export type WsMsgCmdValue = (typeof WsMsgCmd)[keyof typeof WsMsgCmd];
`;
}

/**
 * Generate msg-cmd-map.ts content
 */
function generateMsgCmdMapFile(bindings: Array<{key: string; value: number; messageName: string}>): string {
  const entries = bindings.map(b => {
    return `  ${formatHex(b.value)}: '${b.messageName}',`;
  }).join('\n');

  return `// Auto-generated by protocol scanner
// Do NOT edit manually - run: node scripts/scan-proto.ts
// msgCmd (uint32) -> protobuf message name mapping

export const msgCmdToMessageName: Record<number, string> = {
${entries}
};
`;
}

/**
 * 计算 proto 文件的相对导入路径（从 src/ 目录到 generated 目录中的 _pb.ts 文件）
 */
function computeGeneratedImportPath(protoPath: string, gameId: string): string {
  // proto 文件结构: proto/apps/{gameId}/client-server/messages.proto
  // 生成文件结构: src/proto/generated/apps/{gameId}/client-server/messages_pb.js
  return `./proto/generated/apps/${gameId}/client-server/messages_pb.js`;
}

/**
 * Generate msg-schema-map.ts content
 * 映射 messageName -> protobuf-es Schema，供 protocol-registry 使用
 */
function generateMsgSchemaMapFile(
  bindings: Array<{key: string; value: number; messageName: string}>,
  importPath: string,
): string {
  const schemaImports = bindings.map(b => `${b.messageName}Schema`).join(',\n  ');
  const typeImports = bindings.map(b => b.messageName).join(',\n  ');
  const entries = bindings.map(b => {
    return `  '${b.messageName}': ${b.messageName}Schema,`;
  }).join('\n');

  return `// Auto-generated by protocol scanner
// Do NOT edit manually - run: node scripts/scan-proto.ts
// messageName -> protobuf-es Schema 映射

import type { DescMessage } from '@bufbuild/protobuf';
import {
  ${schemaImports},
} from '${importPath}';

export type {
  ${typeImports},
} from '${importPath}';

/**
 * 所有消息 Schema 的映射表
 * messageName -> DescMessage (protobuf-es schema)
 */
export const msgSchemaMap: Record<string, DescMessage> = {
${entries}
};
`;
}

/**
 * Main scan and generate function
 */
function scanAndGenerate(options: ScanOptions): void {
  console.log(`[ProtoScanner] Scanning proto file: ${options.protoPath}`);
  console.log(`[ProtoScanner] ServiceId=0x${options.serviceId.toString(16).padStart(2, '0')}, ProtocolType=${options.protocolType}`);

  // Parse proto messages
  const messages = parseProtoFile(options.protoPath);
  console.log(`[ProtoScanner] Found ${messages.length} message definitions:`);
  messages.forEach(m => console.log(`  - ${m}`));

  // Build base value: (serviceId << 24) | (protocolType << 20)
  const base = ((options.serviceId & 0xFF) << 24) | ((options.protocolType & 0x0F) << 20);
  console.log(`[ProtoScanner] Base value: ${formatHex(base)}`);

  // Generate bindings with sequential IDs
  const bindings: Array<{key: string; value: number; messageName: string}> = [];
  let seq = 0;

  for (const messageName of messages) {
    const key = messageNameToWsKey(messageName);
    const value = (base | seq) >>> 0;
    bindings.push({ key, value, messageName });
    seq++;
  }

  // Sort by value
  bindings.sort((a, b) => a.value - b.value);

  // Generate msg-types.ts
  const msgTypesContent = generateMsgTypesFile(bindings);

  // Generate msg-cmd-map.ts
  const msgCmdMapContent = generateMsgCmdMapFile(bindings);

  // Generate msg-schema-map.ts
  const importPath = computeGeneratedImportPath(options.protoPath, options.gameId);
  const msgSchemaMapContent = generateMsgSchemaMapFile(bindings, importPath);

  if (options.dryRun) {
    console.log('\n[Dry Run] Generated msg-types.ts:');
    console.log('---');
    console.log(msgTypesContent);
    console.log('---');
    console.log('\n[Dry Run] Generated msg-cmd-map.ts:');
    console.log('---');
    console.log(msgCmdMapContent);
    console.log('---');
    console.log('\n[Dry Run] Generated msg-schema-map.ts:');
    console.log('---');
    console.log(msgSchemaMapContent);
    console.log('---');
  } else {
    // Ensure output directories exist
    for (const outPath of [options.outputPath, options.mapOutputPath, options.schemaMapOutputPath]) {
      const outputDir = path.dirname(outPath);
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }
    }

    fs.writeFileSync(options.outputPath, msgTypesContent, 'utf-8');
    console.log(`[ProtoScanner] Generated ${options.outputPath}`);

    fs.writeFileSync(options.mapOutputPath, msgCmdMapContent, 'utf-8');
    console.log(`[ProtoScanner] Generated ${options.mapOutputPath}`);

    fs.writeFileSync(options.schemaMapOutputPath, msgSchemaMapContent, 'utf-8');
    console.log(`[ProtoScanner] Generated ${options.schemaMapOutputPath}`);
  }

  console.log(`[ProtoScanner] Total bindings: ${bindings.length}`);
  bindings.forEach(b => console.log(`  ${b.key} = ${formatHex(b.value)} -> ${b.messageName}`));
}

// Run
const args = process.argv.slice(2);
const options = parseArgs(args);

try {
  scanAndGenerate(options);
} catch (error) {
  console.error('[ProtoScanner] Error:', error);
  process.exit(1);
}

