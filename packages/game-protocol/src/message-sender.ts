/**
 * Message Sender - Gateway level send function
 *
 * Simplified API for sending protobuf messages with WS frame encoding.
 * Automatically handles:
 * - Message name extraction from message object via $type.name
 * - msgType lookup
 * - Protobuf serialization
 * - WS frame encoding
 */

import { encodeWsFrame } from './ws-codec.js';
import { getBinding } from './protocol-registry.js';

/**
 * Create a protobuf message with type information
 *
 * @param messageName - Protobuf message name (e.g., 'ClickCoordinateRequest')
 * @param data - Plain object data for the protobuf message
 * @returns protobuf.Message instance with $type.name set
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
  return message as T;
}

/**
 * Send a protobuf message (single parameter API)
 *
 * @param message - protobuf.Message instance (created via Type.create() or createMsg())
 * @returns Encoded WS frame ready to send
 *
 * @example
 * const MsgType = getMessageType('ClickCoordinateRequest');
 * const msg = MsgType.create({ x: 100, y: 200 });
 * send(msg);
 */
export function send<T = any>(
  message: T
): Uint8Array {
  const msg = message as any;

  if (!msg.$type || !msg.$type.name) {
    throw new Error('Message object has no $type information. Use Type.create() or createMsg() to create messages.');
  }

  const messageName = msg.$type.name;
  const binding = getBinding(messageName);

  if (!binding) {
    throw new Error(`No binding found for message "${messageName}". Please initialize protocol registry first.`);
  }

  const pbBytes = binding.messageType.encode(msg).finish();
  return encodeWsFrame(binding.msgType, pbBytes);
}

/**
 * Send with explicit message name and data
 */
export function sendRaw<T = any>(
  messageName: string,
  data: T
): Uint8Array {
  const binding = getBinding(messageName);

  if (!binding) {
    throw new Error(`No binding found for message "${messageName}". Please initialize protocol registry first.`);
  }

  const message = binding.messageType.create(data as any);
  const pbBytes = binding.messageType.encode(message).finish();

  return encodeWsFrame(binding.msgType, pbBytes);
}
