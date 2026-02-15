/**
 * Protocol Registry - Maps protobuf types to WsMsgCmd IDs
 *
 * Core abstraction for automatic protocol binding:
 * - Parse proto files to extract message definitions
 * - Auto-generate msgCmd IDs for new messages
 * - Map message names to WsMsgCmd IDs and protobuf Types
 */

import protobuf from 'protobufjs';
import { WsMsgCmd } from './msg-types.js';
import { msgCmdToMessageName } from './msg-cmd-map.js';

/**
 * Message binding information
 */
export interface MessageBinding {
  /** Message name (e.g., 'ClickCoordinateRequest') */
  messageName: string;
  /** WsMsgCmd ID (uint32) */
  msgCmd: number;
  /** Protobuf Type for encoding/decoding */
  messageType: protobuf.Type;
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
  /** Proto file path (required for scanning) */
  protoPath?: string;
  /** Or use pre-loaded proto definition JSON */
  protoDefinition?: any;
  /** Custom msgCmd assignments (msgCmd -> messageName) */
  customTypes?: Record<string, string>;
  /** MsgCmd start value for auto-assignment (default: max(WsMsgCmd) + 1) */
  autoMsgCmdStart?: number;
}

/**
 * Registry state
 */
interface RegistryState {
  bindings: Map<string, MessageBinding>;      // messageName -> binding
  msgCmdToName: Map<number, string>;          // msgCmd -> messageName
  protoRoot: protobuf.Root | null;
  nextAutoMsgCmd: number;
}

/**
 * Compute the default auto-assignment start from existing WsMsgCmd values.
 */
function getDefaultAutoMsgCmdStart(): number {
  const values = Object.values(WsMsgCmd) as number[];
  if (values.length === 0) return 0x0100;
  return Math.max(...values) + 1;
}

const state: RegistryState = {
  bindings: new Map(),
  msgCmdToName: new Map(),
  protoRoot: null,
  nextAutoMsgCmd: getDefaultAutoMsgCmdStart(),
};

/**
 * Get package name from gameId
 */
function getPackageName(gameId: string): string {
  return `${gameId}msg`;
}

/**
 * Initialize protocol registry
 *
 * @param config - Configuration options
 */
export function initializeProtocolRegistry(config: ProtocolBindingConfig = {}): void {
  const {
    gameId = 'netdemo',
    protoPath,
    protoDefinition,
    customTypes = {},
    autoMsgCmdStart = getDefaultAutoMsgCmdStart(),
  } = config;

  // Reset state
  state.bindings.clear();
  state.msgCmdToName.clear();
  state.protoRoot = null;
  state.nextAutoMsgCmd = autoMsgCmdStart;

  // Load proto definition
  if (protoDefinition) {
    state.protoRoot = protobuf.Root.fromJSON(protoDefinition);
  } else if (protoPath) {
    state.protoRoot = protobuf.loadSync(protoPath);
  } else {
    throw new Error('Either protoPath or protoDefinition must be provided');
  }

  // Load WsMsgCmd bindings from existing WsMsgCmd object
  loadExistingWsMsgCmds(gameId);

  // Load custom type bindings
  loadCustomTypes(customTypes, gameId);

  // Scan proto file for unbound messages and auto-assign msgCmds
  scanProtoForUnboundMessages(gameId);
}

/**
 * Load existing WsMsgCmd bindings
 */
function loadExistingWsMsgCmds(gameId: string): void {
  // Convert WsMsgCmd object entries to PascalCase message names
  const wsMsgCmdEntries = Object.entries(WsMsgCmd);

  for (const [key, value] of wsMsgCmdEntries) {
    const messageName = wsMsgCmdKeyToMessageName(key);
    if (!messageName) continue;

    // Get protobuf Type
    try {
      const packageName = getPackageName(gameId);
      const messageType = getProtobufType(messageName, packageName);

      const binding: MessageBinding = {
        messageName,
        msgCmd: value as number,
        messageType,
        packageName,
      };

      state.bindings.set(messageName, binding);
      state.msgCmdToName.set(value as number, messageName);
    } catch (e) {
      // Message type not found in proto, skip
      console.warn(`[ProtocolRegistry] No proto definition for ${messageName}`);
    }
  }
}

/**
 * Load custom type bindings
 */
function loadCustomTypes(customTypes: Record<string, string>, gameId: string): void {
  for (const [msgCmdStr, messageName] of Object.entries(customTypes)) {
    const msgCmd = parseInt(msgCmdStr, 0);

    try {
      const packageName = getPackageName(gameId);
      const messageType = getProtobufType(messageName, packageName);

      const binding: MessageBinding = {
        messageName,
        msgCmd,
        messageType,
        packageName,
      };

      state.bindings.set(messageName, binding);
      state.msgCmdToName.set(msgCmd, messageName);
    } catch (e) {
      console.warn(`[ProtocolRegistry] No proto definition for custom binding ${messageName}`);
    }
  }
}

/**
 * Scan proto file for unbound messages and auto-assign msgCmds
 */
function scanProtoForUnboundMessages(gameId: string): void {
  const packageName = getPackageName(gameId);
  const namespace = state.protoRoot?.lookup(packageName) as protobuf.Namespace | undefined;

  if (!namespace) {
    console.warn(`[ProtocolRegistry] No proto package found: ${packageName}`);
    return;
  }

  // Get all message types in the package
  const messages = namespace.nested || {};

  for (const messageName of Object.keys(messages)) {
    const nested = messages[messageName];
    // Only process protobuf Type objects
    if (!nested || !(nested instanceof protobuf.Type)) {
      continue;
    }
    if (state.bindings.has(messageName)) {
      continue; // Already bound
    }

    // Auto-assign next available msgCmd
    const msgCmd = state.nextAutoMsgCmd++;

    const messageType = getProtobufType(messageName, packageName);

    const binding: MessageBinding = {
      messageName,
      msgCmd,
      messageType,
      packageName,
    };

    state.bindings.set(messageName, binding);
    state.msgCmdToName.set(msgCmd, messageName);

    console.log(`[ProtocolRegistry] Auto-assigned msgCmd 0x${msgCmd.toString(16)} -> ${messageName}`);
  }
}

/**
 * Get protobuf Type for a message name
 */
function getProtobufType(messageName: string, packageName: string): protobuf.Type {
  if (!state.protoRoot) {
    throw new Error('Protocol registry not initialized');
  }

  return state.protoRoot.lookupType(`${packageName}.${messageName}`);
}

/**
 * Convert WsMsgCmd key (e.g., CLICK_COORDINATE_REQ) to message name (e.g., ClickCoordinateRequest)
 */
function wsMsgCmdKeyToMessageName(key: string): string | null {
  // Convert UPPER_SNAKE_CASE to PascalCase
  // CLICK_COORDINATE_REQ -> ClickCoordinateRequest
  return key
    .split('_')
    .map((word) => {
      // Handle REQ/RESP -> Request/Response
      if (word === 'REQ') return 'Request';
      if (word === 'RESP') return 'Response';
      if (word === 'NOTIFICATION') return 'Notification';
      if (word === 'EVENT') return 'Event';
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join('') || null;
}

/**
 * Get protobuf Type by message name
 * Convenience wrapper for developers to create message instances
 */
export function getMessageType(messageName: string): protobuf.Type {
  const binding = state.bindings.get(messageName);
  if (!binding) {
    throw new Error(`No binding found for message "${messageName}". Please initialize protocol registry first.`);
  }
  return binding.messageType;
}

/**
 * Get binding by message name
 */
export function getBinding(messageName: string): MessageBinding | undefined {
  return state.bindings.get(messageName);
}

/**
 * Get binding by msgCmd
 */
export function getBindingByMsgCmd(msgCmd: number): MessageBinding | undefined {
  const messageName = state.msgCmdToName.get(msgCmd);
  return messageName ? state.bindings.get(messageName) : undefined;
}

/**
 * Get message name from msgCmd
 */
export function getMessageName(msgCmd: number): string | undefined {
  return state.msgCmdToName.get(msgCmd);
}

/**
 * Get msgCmd from message name
 */
export function getMsgCmd(messageName: string): number | undefined {
  return state.bindings.get(messageName)?.msgCmd;
}

/**
 * Get all registered bindings
 */
export function getAllBindings(): MessageBinding[] {
  return Array.from(state.bindings.values());
}

/**
 * Export bindings to generate code (for msg-types.ts)
 */
export interface GeneratedBinding {
  key: string;      // e.g., 'CLICK_COORDINATE_REQ'
  value: number;    // e.g., 1
  messageName: string; // e.g., 'ClickCoordinateRequest'
}

export function generateBindings(): GeneratedBinding[] {
  const result: GeneratedBinding[] = [];

  for (const [messageName, binding] of state.bindings.entries()) {
    // Convert PascalCase back to UPPER_SNAKE_CASE
    const key = messageNameToWsMsgCmdKey(messageName);
    result.push({
      key,
      value: binding.msgCmd,
      messageName,
    });
  }

  // Sort by msgCmd
  result.sort((a, b) => a.value - b.value);

  return result;
}

/**
 * Convert message name (PascalCase) to WsMsgCmd key (UPPER_SNAKE_CASE)
 */
function messageNameToWsMsgCmdKey(messageName: string): string {
  // ClickCoordinateRequest -> CLICK_COORDINATE_REQUEST
  return messageName
    .replace(/Request$/, 'REQ')
    .replace(/Response$/, 'RESP')
    .replace(/Notification$/, 'NOTIFICATION')
    .replace(/Event$/, 'EVENT')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .toUpperCase();
}
