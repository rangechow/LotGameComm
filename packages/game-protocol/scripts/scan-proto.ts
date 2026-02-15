#!/usr/bin/env node

/**
 * Prot Proto Scanner
 *
 * Scans proto files, extracts message definitions, and generates WsMsgType bindings.
 * Auto-assigns msgType IDs for new messages.
 *
 * Usage:
 *   node scripts/scan-proto.ts [options]
 *
 * Options:
 *   --gameId <id>     Game ID (default: netdemo)
 *   --proto <path>    Path to proto file
 *   --output <path>   Output file path (default: src/msg-types.ts)
 *   --prefix <hex>    Starting msgType for auto-assigned messages (default: 0x0200)
 *   --dry-run         Print changes without writing file
 */

import * as fs from 'fs';
import * as path from 'path';
import protobuf from 'protobufjs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ScanOptions {
  gameId: string;
  protoPath: string;
  outputPath: string;
  autoMsgTypeStart: number;
  dryRun: boolean;
}

function parseArgs(args: string[]): ScanOptions {
  const options: ScanOptions = {
    gameId: 'netdemo',
    protoPath: path.resolve(__dirname, '../proto/apps/netdemo/client-server/messages.proto'),
    outputPath: path.resolve(__dirname, '../src/msg-types.ts'),
    autoMsgTypeStart: 0x0200,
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
        break;
      case '--prefix':
        options.autoMsgTypeStart = parseInt(args[++i], 0);
        break;
      case '--dry-run':
        options.dryRun = true;
        break;
      case '--help':
      case '-h':
        printHelp();
        process.exit(0);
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
Protobuf Protocol Scanner

Usage: node scan-proto.ts [options]

Options:
  --gameId <id>     Game ID (default: netdemo)
  --proto <path>    Path to proto file
  --output <path>   Output file path (default: src/msg-types.ts)
  --prefix <hex>    Starting msgType for auto-assigned messages (default: 0x0100)
  --dry-run         Print changes without writing file
  --help, -h        Show this help message

Example:
  node scan-proto.ts --gameId netdemo --dry-run
  node scan-proto.ts --output ./src/msg-types.ts
`);
}

/**
 * Parse proto file and extract all message names
 */
function parseProtoFile(protoPath: string): string[] {
  if (!fs.existsSync(protoPath)) {
    throw new Error(`Proto file not found: ${protoPath}`);
  }

  const root = protobuf.loadSync(protoPath);
  const packagePath = path.basename(protoPath, '.proto');
  const packageName = root.nested ? Object.keys(root.nested)[0] : null;

  if (!packageName) {
    return [];
  }

  const pkg = root.nested[packageName];
  if (!pkg || !pkg.nested) {
    return [];
  }

  // Extract message names
  const messages: string[] = [];
  for (const key of Object.keys(pkg.nested)) {
    const nested = pkg.nested[key];
    if (nested && nested instanceof protobuf.Type) {
      messages.push(key);
    }
  }

  return messages.sort();
}

/**
 * Parse existing msg-types.ts file
 */
interface ExistingType {
  key: string;
  value: number;
}

function parseExistingMsgTypes(filePath: string): Map<string, number> {
  const existing = new Map<string, number>();

  if (!fs.existsSync(filePath)) {
    return existing;
  }

  const content = fs.readFileSync(filePath, 'utf-8');

  // Match pattern: KEY : 0xHHHH, (with optional spaces around colon)
  const regex = /(\w+)\s*:\s*(0x[0-9a-fA-F]+|\d+)/g;
  let match;

  while ((match = regex.exec(content)) !== null) {
    const [, key, value] = match;
    existing.set(key, parseInt(value, 0));
  }

  return existing;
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
 * Find the first available auto-assigned msgType gap
 */
function findNextAutoMsgType(existing: Map<string, number>, autoStart: number): number {
  const autoValues = Array.from(existing.values())
    .filter(v => v >= autoStart)
    .sort((a, b) => a - b);

  let next = autoStart;
  for (const v of autoValues) {
    if (v === next) {
      next++;
    } else if (v > next) {
      return next;
    }
  }
  return next;
}

/**
 * Generate msg-types.ts content
 */
function generateMsgTypesFile(bindings: Array<{key: string; value: number; messageName: string}>): string {
  const entries = bindings.map(b => {
    const hex = b.value < 0x100 ? `0x${b.value.toString(16).padStart(2, '0')}` :
                 b.value < 0x10000 ? `0x${b.value.toString(16).padStart(4, '0')}` :
                 b.value.toString();
    return `  ${b.key.padEnd(28)}: ${hex},  // ${b.messageName}`;
  }).join('\n');

  return `// Auto-generated by protocol scanner
// Do NOT edit manually - run: node scripts/scan-proto.ts
// 客户端 <-> 服务端 共享的 WS 命令码 (uint32)

export const WsMsgCmd = {
${entries}
} as const;

export type WsMsgCmdValue = (typeof WsMsgCmd)[keyof typeof WsMsgCmd];
`;
}

/**
 * Main scan and generate function
 */
function scanAndGenerate(options: ScanOptions): void {
  console.log(`[ProtoScanner] Scanning proto file: ${options.protoPath}`);

  // Parse proto messages
  const messages = parseProtoFile(options.protoPath);
  console.log(`[ProtoScanner] Found ${messages.length} message definitions:`);
  messages.forEach(m => console.log(`  - ${m}`));

  // Parse existing msg-types
  const existing = parseExistingMsgTypes(options.outputPath);
  console.log(`[ProtoScanner] Found ${existing.size} existing msgType bindings`);

  // Generate new bindings
  const bindings: Array<{key: string; value: number; messageName: string}> = [];
  let nextAutoMsgType = findNextAutoMsgType(existing, options.autoMsgTypeStart);

  // For each message, determine its msgType
  for (const messageName of messages) {
    const key = messageNameToWsKey(messageName);

    if (existing.has(key)) {
      // Use existing msgType
      bindings.push({
        key,
        value: existing.get(key)!,
        messageName,
      });
    } else {
      // Auto-assign new msgType
      console.log(`[ProtoScanner] Auto-assigning msgType 0x${nextAutoMsgType.toString(16)} -> ${key} (${messageName})`);
      bindings.push({
        key,
        value: nextAutoMsgType++,
        messageName,
      });
    }
  }

  // Sort by msgType for better organization
  bindings.sort((a, b) => a.value - b.value);

  // Generate output
  const content = generateMsgTypesFile(bindings);

  if (options.dryRun) {
    console.log('\n[Dry Run] Generated content:');
    console.log('---');
    console.log(content);
    console.log('---');
  } else {
    // Ensure output directory exists
    const outputDir = path.dirname(options.outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    fs.writeFileSync(options.outputPath, content, 'utf-8');
    console.log(`[ProtoScanner] Generated ${options.outputPath}`);
  }

  console.log(`[ProtoScanner] Total bindings: ${bindings.length}`);
  console.log(`[ProtoScanner] Auto-assigned: ${bindings.filter(b => !existing.has(b.key)).length}`);
  console.log(`[ProtoScanner] Preserved: ${bindings.filter(b => existing.has(b.key)).length}`);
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
