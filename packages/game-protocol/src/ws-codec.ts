/**
 * 共享 WS 帧格式 encode/decode
 *
 * 帧格式:
 * | magic   | 2 bytes | 固定 0xGC17 (0x4C17) |
 * | version | 1 byte  | 协议版本 = 1          |
 * | msgType | 2 bytes | 消息类型 ID           |
 * | bodyLen | 4 bytes | body 长度             |
 * | body    | N bytes | protobuf 编码的消息体 |
 *
 * 使用 DataView, 兼容浏览器和 Node.js
 */

export const WS_MAGIC = 0x4C17;
export const WS_VERSION = 1;
export const WS_HEADER_SIZE = 9; // 2 + 1 + 2 + 4

/**
 * 编码 WS 帧
 */
export function encodeWsFrame(msgType: number, body: Uint8Array): Uint8Array {
  const totalLen = WS_HEADER_SIZE + body.length;
  const buf = new Uint8Array(totalLen);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

  view.setUint16(0, WS_MAGIC);       // magic  (2 bytes)
  view.setUint8(2, WS_VERSION);      // version (1 byte)
  view.setUint16(3, msgType);        // msgType (2 bytes)
  view.setUint32(5, body.length);    // bodyLen (4 bytes)
  buf.set(body, WS_HEADER_SIZE);     // body

  return buf;
}

export interface WsFrame {
  msgType: number;
  body: Uint8Array;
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

  const msgType = view.getUint16(3);
  const bodyLen = view.getUint32(5);

  if (uint8.length < WS_HEADER_SIZE + bodyLen) {
    throw new Error(`WS frame body truncated: have ${uint8.length - WS_HEADER_SIZE}, need ${bodyLen}`);
  }

  const body = uint8.slice(WS_HEADER_SIZE, WS_HEADER_SIZE + bodyLen);
  return { msgType, body };
}
