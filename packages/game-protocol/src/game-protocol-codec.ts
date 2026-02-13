/**
 * GameProtocolCodec - IProtocolCodec implementation backed by protobuf + WS frame v2 encoding.
 *
 * Bridges the generic @rangechow/protocol codec interface with the game-specific
 * protocol registry and WS binary frame format defined in this package.
 *
 * Responsibilities:
 *  - Serialize ProtocolMessage -> binary WS frame v2 (protobuf body)
 *  - Deserialize binary WS frame v2 -> ProtocolMessage
 *  - Delegate message-type resolution to protocol-registry
 *  - Report errors through an optional IEventBus<ProtocolEvents>
 */

import type { IProtocolCodec, ProtocolMessage, ProtocolType, ProtocolEvents } from '@rangechow/protocol';
import type { IEventBus } from '@rangechow/game-events';
import { encodeWsFrame, decodeWsFrame, MsgKind } from './ws-codec.js';
import { getBinding, getBindingByMsgCmd } from './protocol-registry.js';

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

    const flag = message.flag ?? MsgKind.Push;
    const msgCmd = message.msgCmd ?? binding.msgCmd;
    const msgId = message.msgId ?? 0;

    const frame = encodeWsFrame({ flag, msgCmd, msgId, body: pbBytes });
    return frame.buffer.slice(frame.byteOffset, frame.byteOffset + frame.byteLength) as ArrayBuffer;
  }

  deserialize(data: string | ArrayBuffer): ProtocolMessage {
    const uint8 = data instanceof ArrayBuffer
      ? new Uint8Array(data)
      : new Uint8Array(0); // string input is not expected for protobuf codec

    const frame = decodeWsFrame(uint8);

    const binding = getBindingByMsgCmd(frame.msgCmd);
    if (!binding) {
      throw new Error(
        `[GameProtocolCodec] No binding found for msgCmd: 0x${frame.msgCmd.toString(16)}`
      );
    }

    const decoded = binding.messageType.decode(frame.body);
    const plainObj = binding.messageType.toObject(decoded);

    return {
      type: binding.messageName,
      data: plainObj,
      timestamp: Date.now(),
      flag: frame.flag,
      msgCmd: frame.msgCmd,
      msgId: frame.msgId,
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

  serializeBytes(msgCmd: number, pbBytes: Uint8Array, msgId: number = 0, flag: number = MsgKind.Push): ArrayBuffer {
    const frame = encodeWsFrame({ flag, msgCmd, msgId, body: pbBytes });
    return frame.buffer.slice(frame.byteOffset, frame.byteOffset + frame.byteLength) as ArrayBuffer;
  }

  // ─── Lifecycle ────────────────────────────────────────────

  destroy(): void {
    // No resources to release. The protocol registry is module-level state
    // managed independently of codec instances.
  }
}
