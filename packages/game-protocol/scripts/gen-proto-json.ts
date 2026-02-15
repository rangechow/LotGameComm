#!/usr/bin/env node

/**
 * Proto JSON Generator
 *
 * Loads proto file(s) using protobufjs and outputs the JSON representation
 * for use in browser/client environments where file-system proto loading
 * is not available.
 *
 * Usage:
 *   node scripts/gen-proto-json.ts [options]
 *
 * Options:
 *   --proto <path>    Path to proto file (default: proto/apps/netdemo/client-server/messages.proto)
 *   --output <path>   Output JSON file path (default: src/proto/netdemo-proto.json)
 *   --dry-run         Print JSON without writing file
 */

import * as fs from 'fs';
import * as path from 'path';
import protobuf from 'protobufjs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface GenOptions {
  protoPath: string;
  outputPath: string;
  dryRun: boolean;
}

function parseArgs(args: string[]): GenOptions {
  const options: GenOptions = {
    protoPath: path.resolve(__dirname, '../proto/apps/netdemo/client-server/messages.proto'),
    outputPath: path.resolve(__dirname, '../src/proto/netdemo-proto.json'),
    dryRun: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--proto':
        options.protoPath = path.resolve(args[++i]);
        break;
      case '--output':
        options.outputPath = path.resolve(args[++i]);
        break;
      case '--dry-run':
        options.dryRun = true;
        break;
      case '--help':
      case '-h':
        console.log(`
Proto JSON Generator

Usage: node gen-proto-json.ts [options]

Options:
  --proto <path>    Path to proto file
  --output <path>   Output JSON file path
  --dry-run         Print JSON without writing file
  --help, -h        Show this help message
`);
        process.exit(0);
    }
  }

  return options;
}

function generate(options: GenOptions): void {
  console.log(`[GenProtoJSON] Loading proto: ${options.protoPath}`);

  if (!fs.existsSync(options.protoPath)) {
    throw new Error(`Proto file not found: ${options.protoPath}`);
  }

  const root = protobuf.loadSync(options.protoPath);
  const json = root.toJSON();
  const content = JSON.stringify(json, null, 2) + '\n';

  if (options.dryRun) {
    console.log('\n[Dry Run] Generated JSON:');
    console.log(content);
  } else {
    const outputDir = path.dirname(options.outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    fs.writeFileSync(options.outputPath, content, 'utf-8');
    console.log(`[GenProtoJSON] Generated ${options.outputPath}`);
  }
}

// Run
const args = process.argv.slice(2);
const options = parseArgs(args);

try {
  generate(options);
} catch (error) {
  console.error('[GenProtoJSON] Error:', error);
  process.exit(1);
}
