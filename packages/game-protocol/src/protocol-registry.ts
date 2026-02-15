/**
 * Protocol Registry - Maps protobuf-es schemas to WsMsgCmd IDs
 *
 * Core abstraction for protocol binding:
 * - Use protobuf-es generated schemas for message encoding/decoding
 * - Map message names to WsMsgCmd IDs and protobuf-es schemas
 * - Static binding via auto-generated msg-schema-map
 */

import type { DescMessage } from '@bufbuild/protobuf';
import { WsMsgCmd } from './msg-types.js';
import { msgCmdToMessageName } from './msg-cmd-map.js';
import { msgSchemaMap } from './msg-schema-map.js';

/**
 * Message binding information
 */
export interface MessageBinding {
  /** Message name (e.g., 'ClickCoordinateRequest') */
  messageName: string;
  /** WsMsgCmd ID (uint32) */
  msgCmd: number;
  /** protobuf-es DescMessage schema for encoding/decoding */
  schema: DescMessage;
  /** Package name (e.g., 'netdemomsg') */
  packageName: string;
}

/**
 * Direction of the message
 */
export enum MessageDirection {
  REQUEST = 'request',
  RESPONSE = 'response',
  BOTH = 'both',
}

/**
 * Protocol binding configuration
 */
export interface ProtocolBindingConfig {
  gameId?: string;
}

/**
 * Registry state
 */
interface RegistryState {
  bindings: Map<string, MessageBinding>;      // messageName -> binding
  msgCmdToName: Map<number, string>;          // msgCmd -> messageName
  initialized: boolean;
}

const state: RegistryState = {
  bindings: new Map(),
  msgCmdToName: new Map(),
  initialized: false,
};

/**
 * Get package name from gameId
 */
function getPackageName(gameId: string): string {
  return `${gameId}msg`;
}

/**
 * Convert WsMsgCmd key (UPPER_SNAKE) to PascalCase message name
 *
 * E.g., 'TEXT_REQ' -> 'TextRequest', 'CLICK_COORDINATE_RESP' -> 'ClickCoordinateResponse'
 */
function wsMsgCmdKeyToMessageName(key: string): string | null {
  // 使用 msgCmdToMessageName 反查
  const wsValue = (WsMsgCmd as Record<string, number>)[key];
  if (wsValue === undefined) return null;
  return msgCmdToMessageName[wsValue] ?? null;
}

/**
 * Initialize protocol registry
 *
 * 使用 protobuf-es 生成的静态 Schema 映射构建绑定关系
 *
 * @param config - Configuration options
 */
export function initializeProtocolRegistry(config: ProtocolBindingConfig = {}): void {
  const { gameId = 'netdemo' } = config;

  // Reset state
  state.bindings.clear();
  state.msgCmdToName.clear();
  state.initialized = false;

  const packageName = getPackageName(gameId);

  // 从 WsMsgCmd 和 msgSchemaMap 构建绑定
  const wsMsgCmdEntries = Object.entries(WsMsgCmd);

  for (const [key, value] of wsMsgCmdEntries) {
    const messageName = wsMsgCmdKeyToMessageName(key);
    if (!messageName) continue;

    // 从 msgSchemaMap 获取 protobuf-es schema
    const schema = msgSchemaMap[messageName];
    if (!schema) {
      console.warn(`[ProtocolRegistry] No schema found for ${messageName}`);
      continue;
    }

    const binding: MessageBinding = {
      messageName,
      msgCmd: value as number,
      schema,
      packageName,
    };

    state.bindings.set(messageName, binding);
    state.msgCmdToName.set(value as number, messageName);
  }

  state.initialized = true;
}

// ─── Public Query API ────────────────────────────────────────

/**
 * Get binding by message name
 */
export function getBinding(messageName: string): MessageBinding | undefined {
  ensureInitialized();
  return state.bindings.get(messageName);
}

/**
 * Get binding by msgCmd
 */
export function getBindingByMsgCmd(msgCmd: number): MessageBinding | undefined {
  ensureInitialized();
  const messageName = state.msgCmdToName.get(msgCmd);
  if (!messageName) return undefined;
  return state.bindings.get(messageName);
}

/**
 * Get all bindings as an array
 */
export function getAllBindings(): MessageBinding[] {
  ensureInitialized();
  return Array.from(state.bindings.values());
}

/**
 * Get msgCmd for a message name
 */
export function getMsgCmd(messageName: string): number | undefined {
  const binding = getBinding(messageName);
  return binding?.msgCmd;
}

/**
 * Get message name for a msgCmd
 */
export function getMessageName(msgCmd: number): string | undefined {
  ensureInitialized();
  return state.msgCmdToName.get(msgCmd);
}

/**
 * Check if the registry has been initialized
 */
export function isRegistryInitialized(): boolean {
  return state.initialized;
}

/**
 * Get binding count
 */
export function getBindingCount(): number {
  ensureInitialized();
  return state.bindings.size;
}

// ─── Internal helpers ─────────────────────────────────────────

function ensureInitialized(): void {
  if (!state.initialized) {
    // 自动初始化（使用默认配置）
    initializeProtocolRegistry();
  }
}
