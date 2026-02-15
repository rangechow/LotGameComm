/**
 * Message Receiver - Gateway level receive functions
 *
 * 使用 protobuf-es 强类型 API 进行消息反序列化。
 * 自动处理:
 * - WS frame v2 解码
 * - msgCmd -> schema 查找（通过 registry）
 * - protobuf-es 反序列化
 * - 消息分发到注册的 handler
 */

import { fromBinary, type MessageShape, type DescMessage } from '@bufbuild/protobuf';
import { decodeWsFrame, type WsFrame } from './ws-codec.js';
import { getBindingByMsgCmd, getBinding, type MessageBinding } from './protocol-registry.js';

/**
 * Decoded message with protobuf payload
 */
export interface ReceivedMessage<T = unknown> {
  msgCmd: number;
  msgId: number;
  flag: number;
  messageName: string;
  payload: T;
}

/**
 * Message handler type
 */
export type MessageHandler<T = unknown> = (payload: T, msgId: number, flag: number) => void;

/**
 * Handler registration entry
 */
type HandlerEntry = {
  handler: (payload: unknown, msgId: number, flag: number) => void;
};

/**
 * Registered message handlers (by message name)
 */
const handlers: Map<string, HandlerEntry> = new Map();

/**
 * Fallback handler for unregistered messages
 */
let fallbackHandler: ((msgCmd: number, data: Uint8Array, msgId: number, flag: number) => void) | null = null;

/**
 * 注册消息处理函数（通过 messageName 字符串）
 *
 * @param messageName - Protobuf message name (e.g., 'ClickCoordinateResponse')
 * @param handler - Callback function with decoded payload, msgId, and flag
 */
export function register<T = unknown>(
  messageName: string,
  handler: MessageHandler<T>,
): void {
  handlers.set(messageName, { handler: handler as (payload: unknown, msgId: number, flag: number) => void });
}

/**
 * Unregister a message handler
 */
export function unregister(messageName: string): void {
  handlers.delete(messageName);
}

/**
 * Register a fallback handler for messages without specific handlers
 */
export function registerFallback(handler: (msgCmd: number, data: Uint8Array, msgId: number, flag: number) => void): void {
  fallbackHandler = handler;
}

/**
 * Unregister fallback handler
 */
export function unregisterFallback(): void {
  fallbackHandler = null;
}

/**
 * Process received binary data (WS frame v2) - automatic dispatch
 *
 * @param data - Binary data (ArrayBuffer or Uint8Array)
 */
export function receive(data: ArrayBuffer | Uint8Array): void {
  try {
    // Decode WS frame v2
    const frame: WsFrame = decodeWsFrame(data);

    // Look up binding by msgCmd
    const binding = getBindingByMsgCmd(frame.msgCmd);

    if (!binding) {
      if (fallbackHandler) {
        fallbackHandler(frame.msgCmd, frame.body, frame.msgId, frame.flag);
      }
      return;
    }

    // Check if handler is registered
    const handlerEntry = handlers.get(binding.messageName);
    if (!handlerEntry) {
      if (fallbackHandler) {
        fallbackHandler(frame.msgCmd, frame.body, frame.msgId, frame.flag);
      }
      return;
    }

    // 使用 protobuf-es fromBinary 解码
    const decodedPayload = fromBinary(binding.schema, frame.body);

    // Call handler with decoded payload, msgId, and flag
    handlerEntry.handler(decodedPayload, frame.msgId, frame.flag);
  } catch (err) {
    console.error('[receive] Failed to process message:', err);
  }
}

/**
 * Receive and decode a specific message type (one-time, 强类型)
 *
 * @param schema - protobuf-es GenMessage schema
 * @param data - Binary data (ArrayBuffer or Uint8Array)
 * @returns Decoded payload or null if message doesn't match
 */
export function receiveOnce<T extends DescMessage>(
  schema: T,
  data: ArrayBuffer | Uint8Array,
): MessageShape<T> | null {
  try {
    const frame: WsFrame = decodeWsFrame(data);

    const binding = getBinding(schema.name);
    if (!binding) {
      console.warn(`[receiveOnce] No binding for ${schema.name}`);
      return null;
    }

    if (frame.msgCmd !== binding.msgCmd) {
      return null;
    }

    return fromBinary(schema, frame.body) as MessageShape<T>;
  } catch (err) {
    console.error('[receiveOnce] Failed:', err);
    return null;
  }
}

/**
 * Decode WS frame only (get frame info without protobuf decoding)
 */
export function peekFrame(data: ArrayBuffer | Uint8Array): WsFrame | null {
  try {
    return decodeWsFrame(data);
  } catch (err) {
    return null;
  }
}

/**
 * Get message name from raw data (without decoding payload)
 */
export function getMessageNameFromData(data: ArrayBuffer | Uint8Array): string | null {
  try {
    const frame: WsFrame = decodeWsFrame(data);
    const binding = getBindingByMsgCmd(frame.msgCmd);
    return binding?.messageName || null;
  } catch (err) {
    return null;
  }
}
