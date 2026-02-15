/**
 * Message Sender - Gateway level send function
 *
 * 使用 protobuf-es 强类型 API 进行消息创建和序列化。
 * 自动处理:
 * - Schema 查找与 msgCmd 映射
 * - protobuf-es 序列化
 * - WS frame v2 编码 (flag/msgCmd/msgId)
 */

import { create, toBinary, type MessageShape, type DescMessage } from '@bufbuild/protobuf';
import { encodeWsFrame, MsgKind } from './ws-codec.js';
import { getBinding } from './protocol-registry.js';

/**
 * 通过 messageName 创建 protobuf 消息并编码为 WS frame
 *
 * @param messageName - Protobuf message name (e.g., 'ClickCoordinateRequest')
 * @param data - Plain object data for the protobuf message
 * @param flag - Message direction flag (default: MsgKind.Request)
 * @param msgId - Request/response correlation ID (default: 0)
 * @returns Encoded WS frame v2 ready to send
 */
export function sendByName(
  messageName: string,
  data: Record<string, unknown>,
  flag: number = MsgKind.Request,
  msgId: number = 0,
): Uint8Array {
  const binding = getBinding(messageName);

  if (!binding) {
    throw new Error(`No binding found for message "${messageName}". Please initialize protocol registry first.`);
  }

  const message = create(binding.schema, data);
  const pbBytes = toBinary(binding.schema, message);

  return encodeWsFrame({ flag, msgCmd: binding.msgCmd, msgId, body: pbBytes });
}

/**
 * 通过强类型 Schema 发送 protobuf 消息（推荐方式）
 *
 * 使用方式:
 * ```ts
 * import { TextRequestSchema } from '@rangechow/game-protocol';
 * const frame = sendMsg(TextRequestSchema, { text: 'hello' });
 * ```
 *
 * @param schema - protobuf-es GenMessage schema
 * @param data - Strongly typed message data
 * @param flag - Message direction flag (default: MsgKind.Request)
 * @param msgId - Request/response correlation ID (default: 0)
 * @returns Encoded WS frame v2 ready to send
 */
export function sendMsg<T extends DescMessage>(
  schema: T,
  data: MessageShape<T>,
  flag: number = MsgKind.Request,
  msgId: number = 0,
): Uint8Array {
  const binding = getBinding(schema.name);

  if (!binding) {
    throw new Error(`No binding found for message "${schema.name}". Please initialize protocol registry first.`);
  }

  const pbBytes = toBinary(schema, data);
  return encodeWsFrame({ flag, msgCmd: binding.msgCmd, msgId, body: pbBytes });
}

/**
 * 通过强类型 Schema 创建消息（不发送）
 *
 * 使用方式:
 * ```ts
 * import { TextRequestSchema, type TextRequest } from '@rangechow/game-protocol';
 * const msg: TextRequest = createMsg(TextRequestSchema, { text: 'hello' });
 * ```
 */
export function createMsg<T extends DescMessage>(
  schema: T,
  data?: MessageShape<T>,
): MessageShape<T> {
  return create(schema, data);
}
