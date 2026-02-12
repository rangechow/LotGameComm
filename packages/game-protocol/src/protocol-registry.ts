/**
 * Protocol Registry - Maps protobuf types to WsMsgType IDs
 *
 * Core abstraction for automatic protocol binding:
 * - Parse proto files to extract message definitions
 * - Auto-generate msgType IDs for new messages
 * - Map message names to WsMsgType IDs and protobuf Types
 */

import protobuf from 'protobufjs';
import { WsMsgType } from './msg-types.js';

/**
 * Message binding information
 */
export interface MessageBinding {
  /** Message name (e.g., 'ClickCoordinateRequest') */
  messageName: string;
  /** WsMsgType ID */
  msgType: number;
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
  /** Custom msgType assignments (msgType -> messageName) */
  customTypes?: Record<string, string>;
  /** MsgType start value for auto-assignment (default: 0x0100) */
  autoMsgTypeStart?: number;
}

/**
 * Registry state
 */
interface RegistryState {
  bindings: Map<string, MessageBinding>;      // messageName -> binding
  msgTypeToName: Map<number, string>;         // msgType -> messageName
  protoRoot: protobuf.Root | null;
  nextAutoMsgType: number;
}

const state: RegistryState = {
  bindings: new Map(),
  msgTypeToName: new Map(),
  protoRoot: null,
  nextAutoMsgType: 0x0100,  // Start from 0x0100 for auto-assigned types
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
    autoMsgTypeStart = 0x0100,
  } = config;

  // Reset state
  state.bindings.clear();
  state.msgTypeToName.clear();
  state.protoRoot = null;
  state.nextAutoMsgType = autoMsgTypeStart;

  // Load proto definition
  if (protoDefinition) {
    state.protoRoot = protobuf.Root.fromJSON(protoDefinition);
  } else if (protoPath) {
    state.protoRoot = protobuf.loadSync(protoPath);
  } else {
    throw new Error('Either protoPath or protoDefinition must be provided');
  }

  // Load WsMsgType bindings from existing WsMsgType object
  loadExistingWsMsgTypes(gameId);

  // Load custom type bindings
  loadCustomTypes(customTypes, gameId);

  // Scan proto file for unbound messages and auto-assign msgTypes
  scanProtoForUnboundMessages(gameId);
}

/**
 * Load existing WsMsgType bindings
 */
function loadExistingWsMsgTypes(gameId: string): void {
  // Convert WsMsgType object entries to PascalCase message names
  const wsMsgTypeEntries = Object.entries(WsMsgType);

  for (const [key, value] of wsMsgTypeEntries) {
    const messageName = wsMsgTypeKeyToMessageName(key);
    if (!messageName) continue;

    // Get protobuf Type
    try {
      const packageName = getPackageName(gameId);
      const messageType = getProtobufType(messageName, packageName);

      const binding: MessageBinding = {
        messageName,
        msgType: value as number,
        messageType,
        packageName,
      };

      state.bindings.set(messageName, binding);
      state.msgTypeToName.set(value as number, messageName);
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
  for (const [msgTypeStr, messageName] of Object.entries(customTypes)) {
    const msgType = parseInt(msgTypeStr, 0);

    try {
      const packageName = getPackageName(gameId);
      const messageType = getProtobufType(messageName, packageName);

      const binding: MessageBinding = {
        messageName,
        msgType,
        messageType,
        packageName,
      };

      state.bindings.set(messageName, binding);
      state.msgTypeToName.set(msgType, messageName);
    } catch (e) {
      console.warn(`[ProtocolRegistry] No proto definition for custom binding ${messageName}`);
    }
  }
}

/**
 * Scan proto file for unbound messages and auto-assign msgTypes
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

    // Auto-assign next available msgType
    const msgType = state.nextAutoMsgType++;

    const messageType = getProtobufType(messageName, packageName);

    const binding: MessageBinding = {
      messageName,
      msgType,
      messageType,
      packageName,
    };

    state.bindings.set(messageName, binding);
    state.msgTypeToName.set(msgType, messageName);

    console.log(`[ProtocolRegistry] Auto-assigned msgType 0x${msgType.toString(16)} -> ${messageName}`);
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
 * Convert WsMsgType key (e.g., CLICK_COORDINATE_REQ) to message name (e.g., ClickCoordinateRequest)
 */
function wsMsgTypeKeyToMessageName(key: string): string | null {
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
 * Get binding by msgType
 */
export function getBindingByMsgType(msgType: number): MessageBinding | undefined {
  const messageName = state.msgTypeToName.get(msgType);
  return messageName ? state.bindings.get(messageName) : undefined;
}

/**
 * Get message name from msgType
 */
export function getMessageName(msgType: number): string | undefined {
  return state.msgTypeToName.get(msgType);
}

/**
 * Get msgType from message name
 */
export function getMsgType(messageName: string): number | undefined {
  return state.bindings.get(messageName)?.msgType;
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
    const key = messageNameToWsMsgTypeKey(messageName);
    result.push({
      key,
      value: binding.msgType,
      messageName,
    });
  }

  // Sort by msgType
  result.sort((a, b) => a.value - b.value);

  return result;
}

/**
 * Convert message name (PascalCase) to WsMsgType key (UPPER_SNAKE_CASE)
 */
function messageNameToWsMsgTypeKey(messageName: string): string {
  // ClickCoordinateRequest -> CLICK_COORDINATE_REQUEST
  return messageName
    .replace(/Request$/, 'REQ')
    .replace(/Response$/, 'RESP')
    .replace(/Notification$/, 'NOTIFICATION')
    .replace(/Event$/, 'EVENT')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .toUpperCase();
}
