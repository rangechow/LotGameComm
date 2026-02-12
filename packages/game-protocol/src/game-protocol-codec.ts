/**
 * GameProtocolCodec - IProtocolCodec implementation backed by protobuf + WS frame encoding.
 *
 * Bridges the generic @rangechow/protocol codec interface with the game-specific
 * protocol registry and WS binary frame format defined in this package.
 *
 * Responsibilities:
 *  - Serialize ProtocolMessage -> binary WS frame (protobuf body)
 *  - Deserialize binary WS frame -> ProtocolMessage
 *  - Delegate message-type resolution to protocol-registry
 *  - Report errors through an optional IEventBus<ProtocolEvents>
 */

import type { IProtocolCodec, ProtocolMessage, ProtocolType, ProtocolEvents } from '@rangechow/protocol';
import type { IEventBus } from '@rangechow/game-events';
import { encodeWsFrame, decodeWsFrame } from './ws-codec.js';
import { getBinding, getBindingByMsgType } from './protocol-registry.js';

export class GameProtocolCodec implements IProtocolCodec {
  private readonly eventBus: IEventBus<ProtocolEvents> | undefined;

  constructor(eventBus?: IEventBus<ProtocolEvents>) {
    this.eventBus = eventBus;
  }

  // ─── Core codec operations ────────────────────────────────

  serialize(message: ProtocolMessage): ArrayBuffer {
    // If data is a protobuf.Message instance (has $type), use its type name and encode directly
    const data = message.data;
    const isProtoMessage = data && data.$type && data.$type.name;

    const messageName = isProtoMessage ? data.$type.name : message.type;
    const binding = getBinding(messageName);
    if (!binding) {
      throw new Error(`[GameProtocolCodec] No binding found for message type: ${messageName}`);
    }

    let pbBytes: Uint8Array;
    if (isProtoMessage) {
      // Already a protobuf Message instance, encode directly
      pbBytes = binding.messageType.encode(data).finish();
    } else {
      // Plain object, create message first then encode
      const msg = binding.messageType.create(data || {});
      pbBytes = binding.messageType.encode(msg).finish();
    }

    const frame = encodeWsFrame(binding.msgType, pbBytes);
    return frame.buffer.slice(frame.byteOffset, frame.byteOffset + frame.byteLength) as ArrayBuffer;
  }

  deserialize(data: string | ArrayBuffer): ProtocolMessage {
    const uint8 = data instanceof ArrayBuffer
      ? new Uint8Array(data)
      : new Uint8Array(0); // string input is not expected for protobuf codec

    const frame = decodeWsFrame(uint8);

    const binding = getBindingByMsgType(frame.msgType);
    if (!binding) {
      throw new Error(
        `[GameProtocolCodec] No binding found for msgType: 0x${frame.msgType.toString(16)}`
      );
    }

    const decoded = binding.messageType.decode(frame.body);
    const plainObj = binding.messageType.toObject(decoded);

    return {
      type: binding.messageName,
      data: plainObj,
      timestamp: Date.now(),
    };
  }

  // ─── Validation & wrapping ────────────────────────────────

  validate(message: ProtocolMessage): boolean {
    return !!getBinding(message.type);
  }

  wrap(message: ProtocolMessage): ProtocolMessage {
    return {
      ...message,
      timestamp: message.timestamp || Date.now(),
    };
  }

  // ─── Safe serialize / deserialize with error reporting ────

  serializeAndEmit(message: ProtocolMessage): string | ArrayBuffer | null {
    try {
      return this.serialize(message);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      if (this.eventBus) {
        this.eventBus.emit('protocol-error', error);
      } else {
        console.error('[GameProtocolCodec] serialize error:', error);
      }
      return null;
    }
  }

  receiveAndDeserialize(data: string | ArrayBuffer): ProtocolMessage | null {
    try {
      return this.deserialize(data);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      if (this.eventBus) {
        this.eventBus.emit('protocol-error', error);
      } else {
        console.error('[GameProtocolCodec] deserialize error:', error);
      }
      return null;
    }
  }

  // ─── Metadata ─────────────────────────────────────────────

  getFormat(): ProtocolType {
    return 'protobuf';
  }

  // ─── Raw body framing ────────────────────────────────────

  serializeBytes(msgType: number, pbBytes: Uint8Array): ArrayBuffer {
    const frame = encodeWsFrame(msgType, pbBytes);
    return frame.buffer.slice(frame.byteOffset, frame.byteOffset + frame.byteLength) as ArrayBuffer;
  }

  // ─── Lifecycle ────────────────────────────────────────────

  destroy(): void {
    // No resources to release. The protocol registry is module-level state
    // managed independently of codec instances.
  }
}
