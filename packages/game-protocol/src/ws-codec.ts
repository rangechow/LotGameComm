/**
 * 共享 WS 帧格式 encode/decode (v2)
 *
 * 帧格式:
 * | magic   | 2 bytes | 固定 0x4C17               |
 * | version | 1 byte  | 协议版本 = 2              |
 * | flag    | 1 byte  | 位域 (bit0-1: MsgKind)    |
 * | msgCmd  | 4 bytes | 命令码 (uint32)           |
 * | msgId   | 4 bytes | 请求/响应关联 ID (uint32) |
 * | bodyLen | 4 bytes | body 长度                 |
 * | body    | N bytes | protobuf 编码的消息体     |
 *
 * 使用 DataView, 兼容浏览器和 Node.js
 */

export const WS_MAGIC = 0x4C17;
export const WS_VERSION = 2;
export const WS_HEADER_SIZE = 16; // 2 + 1 + 1 + 4 + 4 + 4

/**
 * 消息方向
 */
export enum MsgKind {
  Request = 0x00,
  Response = 0x01,
  Push = 0x02,
}

/**
 * WS 帧结构
 */
export interface WsFrame {
  flag: number;
  msgCmd: number;
  msgId: number;
  body: Uint8Array;
}

/**
 * 编码 WS 帧
 */
export function encodeWsFrame(frame: WsFrame): Uint8Array {
  const totalLen = WS_HEADER_SIZE + frame.body.length;
  const buf = new Uint8Array(totalLen);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

  view.setUint16(0, WS_MAGIC);          // magic   (2 bytes)
  view.setUint8(2, WS_VERSION);         // version (1 byte)
  view.setUint8(3, frame.flag);         // flag    (1 byte)
  view.setUint32(4, frame.msgCmd);      // msgCmd  (4 bytes)
  view.setUint32(8, frame.msgId);       // msgId   (4 bytes)
  view.setUint32(12, frame.body.length); // bodyLen (4 bytes)
  buf.set(frame.body, WS_HEADER_SIZE);  // body

  return buf;
}

/**
 * 解码 WS 帧
 */
export function decodeWsFrame(data: Uint8Array | ArrayBuffer): WsFrame {
  const uint8 = data instanceof Uint8Array ? data : new Uint8Array(data);

  if (uint8.length < WS_HEADER_SIZE) {
    throw new Error(`WS frame too short: ${uint8.length} < ${WS_HEADER_SIZE}`);
  }

  const view = new DataView(uint8.buffer, uint8.byteOffset, uint8.byteLength);

  const magic = view.getUint16(0);
  if (magic !== WS_MAGIC) {
    throw new Error(`Invalid WS magic: 0x${magic.toString(16)}, expected 0x${WS_MAGIC.toString(16)}`);
  }

  const version = view.getUint8(2);
  if (version !== WS_VERSION) {
    throw new Error(`Unsupported WS version: ${version}, expected ${WS_VERSION}`);
  }

  const flag = view.getUint8(3);
  const msgCmd = view.getUint32(4);
  const msgId = view.getUint32(8);
  const bodyLen = view.getUint32(12);

  if (uint8.length < WS_HEADER_SIZE + bodyLen) {
    throw new Error(`WS frame body truncated: have ${uint8.length - WS_HEADER_SIZE}, need ${bodyLen}`);
  }

  const body = uint8.slice(WS_HEADER_SIZE, WS_HEADER_SIZE + bodyLen);
  return { flag, msgCmd, msgId, body };
}
