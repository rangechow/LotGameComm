/**
 * Message Sender - Gateway level send function
 *
 * Simplified API for sending protobuf messages with WS frame encoding.
 * Automatically handles:
 * - Message name extraction from message object
 * - msgType lookup
 * - Protobuf serialization
 * - WS frame encoding
 */

import { encodeWsFrame } from './ws-codec.js';
import { getBinding } from './protocol-registry.js';

/**
 * Hidden symbol to store message name in message objects
 */
const MESSAGE_NAME_SYMBOL = Symbol('messageName');

/**
 * Mark an object with its protobuf message name
 * Used internally by createMsg factory
 */
export function markMessageName(obj: any, messageName: string): void {
  Object.defineProperty(obj, MESSAGE_NAME_SYMBOL, {
    value: messageName,
    enumerable: false,
    configurable: false,
  });
}

/**
 * Get message name from a marked message object
 */
export function getMessageNameFromObject(obj: any): string | undefined {
  return obj[MESSAGE_NAME_SYMBOL];
}

/**
 * Create a protobuf message with type information
 *
 * @param messageName - Protobuf message name (e.g., 'ClickCoordinateRequest')
 * @param data - Plain object data for the protobuf message
 * @returns Message object with embedded type information
 *
 * @example
 * const request = createMsg('ClickCoordinateRequest', { x: 100, y: 200 });
 * send(request);
 */
export function createMsg<T = any>(
  messageName: string,
  data: T
): T {
  const binding = getBinding(messageName);

  if (!binding) {
    throw new Error(`No binding found for message "${messageName}". Please initialize protocol registry first.`);
  }

  const message = binding.messageType.create(data as any);
  markMessageName(message, messageName);

  return message as T;
}

/**
 * Send a protobuf message (single parameter API)
 *
 * @param message - Message object created by createMsg factory
 * @returns Encoded WS frame ready to send
 *
 * @example
 * const request = createMsg('ClickCoordinateRequest', { x: 100, y: 200 });
 * send(request);
 *
 * // Or one-liner
 * send(createMsg('ClickCoordinateResponse', { ret: 0 }));
 */
export function send<T = any>(
  message: T
): Uint8Array {
  // Get message name from hidden property
  const messageName = getMessageNameFromObject(message);

  if (!messageName) {
    throw new Error('Message object has no type information. Use createMsg() to create messages.');
  }

  // Get binding from registry
  const binding = getBinding(messageName);

  if (!binding) {
    throw new Error(`No binding found for message "${messageName}". Please initialize protocol registry first.`);
  }

  // Encode the message using binding's message type
  const pbBytes = binding.messageType.encode(message as any).finish();

  // Encode with WS frame header
  return encodeWsFrame(binding.msgType, pbBytes);
}

/**
 * Legacy API - send with explicit message name and data
 * Kept for backward compatibility, but recommends using createMsg + send
 */
export function sendRaw<T = any>(
  messageName: string,
  data: T
): Uint8Array {
  // Get binding from registry
  const binding = getBinding(messageName);

  if (!binding) {
    throw new Error(`No binding found for message "${messageName}". Please initialize protocol registry first.`);
  }

  // Create and encode message
  const message = binding.messageType.create(data as any);
  const pbBytes = binding.messageType.encode(message).finish();

  // Encode with WS frame header
  return encodeWsFrame(binding.msgType, pbBytes);
}
