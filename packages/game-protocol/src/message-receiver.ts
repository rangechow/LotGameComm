/**
 * Message Receiver - Gateway level receive functions
 *
 * Simplified API for receiving protobuf messages with automatic:
 * - WS frame v2 decoding
 * - msgCmd to message name lookup via registry
 * - Protobuf deserialization
 * - Message dispatch to registered handlers
 */

import { decodeWsFrame, WsFrame } from './ws-codec.js';
import { getBindingByMsgCmd, getBinding, type MessageBinding } from './protocol-registry.js';

/**
 * Decoded message with protobuf payload
 */
export interface ReceivedMessage<T = any> {
  msgCmd: number;
  msgId: number;
  flag: number;
  messageName: string;
  payload: T;
}

/**
 * Message handler type
 */
export type MessageHandler<T = any> = (payload: T, msgId: number, flag: number) => void;

/**
 * Handler registration entry
 */
type HandlerEntry = {
  handler: (payload: any, msgId: number, flag: number) => void;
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
 * Register a message handler by message name
 *
 * @param messageName - Protobuf message name (e.g., 'ClickCoordinateResponse')
 * @param handler - Callback function with decoded payload, msgId, and flag
 */
export function register<T = any>(
  messageName: string,
  handler: MessageHandler<T>
): void {
  handlers.set(messageName, { handler: handler as (payload: any, msgId: number, flag: number) => void });
}

/**
 * Unregister a message handler
 *
 * @param messageName - Protobuf message name to unregister
 */
export function unregister(messageName: string): void {
  handlers.delete(messageName);
}

/**
 * Register a fallback handler for messages without specific handlers
 *
 * @param handler - Callback with msgCmd, raw data, msgId, and flag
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
      // No binding found, invoke fallback or ignore silently
      if (fallbackHandler) {
        fallbackHandler(frame.msgCmd, frame.body, frame.msgId, frame.flag);
      }
      return;
    }

    // Check if handler is registered
    const handlerEntry = handlers.get(binding.messageName);
    if (!handlerEntry) {
      // No handler registered, invoke fallback or ignore silently
      if (fallbackHandler) {
        fallbackHandler(frame.msgCmd, frame.body, frame.msgId, frame.flag);
      }
      return;
    }

    // Decode body as protobuf using binding's message type
    const decodedPayload = decodePayloadWithBinding(frame.body, binding);

    // Call handler with decoded payload, msgId, and flag
    handlerEntry.handler(decodedPayload, frame.msgId, frame.flag);
  } catch (err) {
    console.error('[receive] Failed to process message:', err);
  }
}

/**
 * Decode payload using binding's message type
 */
function decodePayloadWithBinding(body: Uint8Array, binding: MessageBinding): any {
  const message = binding.messageType.decode(body);
  return binding.messageType.toObject(message);
}

/**
 * Receive and decode a specific message type (one-time)
 *
 * @param data - Binary data (ArrayBuffer or Uint8Array)
 * @param messageName - Expected protobuf message name
 * @returns Decoded payload or null if message doesn't match
 */
export function receiveOnce<T = any>(
  data: ArrayBuffer | Uint8Array,
  messageName: string
): T | null {
  try {
    const frame: WsFrame = decodeWsFrame(data);

    // Get binding to find expected msgCmd
    const binding = getBinding(messageName);
    if (!binding) {
      console.warn(`[receiveOnce] No binding for ${messageName}`);
      return null;
    }

    // Check if msgCmd matches
    if (frame.msgCmd !== binding.msgCmd) {
      return null;
    }

    // Decode body as protobuf
    return decodePayloadWithBinding(frame.body, binding) as T;
  } catch (err) {
    console.error('[receiveOnce] Failed:', err);
    return null;
  }
}

/**
 * Decode WS frame only (get frame info without protobuf decoding)
 *
 * @param data - Binary data (ArrayBuffer or Uint8Array)
 * @returns Decoded frame or null if decode fails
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
 *
 * @param data - Binary data (ArrayBuffer or Uint8Array)
 * @returns Message name or null if unknown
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
