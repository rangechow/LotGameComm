/**
 * Message Sender - Gateway level send function
 *
 * Simplified API for sending protobuf messages with WS frame v2 encoding.
 * Automatically handles:
 * - Message name extraction from message object via $type.name
 * - msgCmd lookup
 * - Protobuf serialization
 * - WS frame v2 encoding (with flag/msgCmd/msgId)
 */

import { encodeWsFrame, MsgKind } from './ws-codec.js';
import { getBinding } from './protocol-registry.js';

/**
 * Create a protobuf message with type information
 *
 * @param messageName - Protobuf message name (e.g., 'ClickCoordinateRequest')
 * @param data - Plain object data for the protobuf message
 * @returns protobuf.Message instance with $type.name set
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
 * @param flag - Message direction flag (default: MsgKind.Request)
 * @param msgId - Request/response correlation ID (default: 0)
 * @returns Encoded WS frame v2 ready to send
 */
export function send<T = any>(
  message: T,
  flag: number = MsgKind.Request,
  msgId: number = 0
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
  return encodeWsFrame({ flag, msgCmd: binding.msgCmd, msgId, body: pbBytes });
}

/**
 * Send with explicit message name and data
 */
export function sendRaw<T = any>(
  messageName: string,
  data: T,
  flag: number = MsgKind.Request,
  msgId: number = 0
): Uint8Array {
  const binding = getBinding(messageName);

  if (!binding) {
    throw new Error(`No binding found for message "${messageName}". Please initialize protocol registry first.`);
  }

  const message = binding.messageType.create(data as any);
  const pbBytes = binding.messageType.encode(message).finish();

  return encodeWsFrame({ flag, msgCmd: binding.msgCmd, msgId, body: pbBytes });
}
