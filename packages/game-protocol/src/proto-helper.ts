/**
 * Protobuf encode/decode helpers
 *
 * 手动实现 proto3 编解码, 不依赖 protobufjs 库
 * 兼容浏览器和 Node.js
 *
 * proto3 wire format:
 *   field = (field_number << 3) | wire_type
 *   int32 = varint encoding
 */

// --- Varint helpers ---

function encodeVarint(value: number): Uint8Array {
  // Handle negative numbers via zigzag-like two's complement for int32
  // proto3 int32 is encoded as unsigned varint of the 32-bit two's complement
  if (value < 0) {
    // Negative int32 is encoded as 10-byte varint (sign-extended to 64-bit)
    const buf = new Uint8Array(10);
    let lo = value >>> 0;
    let hi = -1 >>> 0; // 0xFFFFFFFF for negative sign extension
    let pos = 0;
    while (hi > 0 || lo > 0x7F) {
      buf[pos++] = (lo & 0x7F) | 0x80;
      lo = ((lo >>> 7) | (hi << 25)) >>> 0;
      hi = hi >>> 7;
    }
    buf[pos++] = lo & 0x7F;
    return buf.slice(0, pos);
  }
  const parts: number[] = [];
  let v = value >>> 0;
  while (v > 0x7F) {
    parts.push((v & 0x7F) | 0x80);
    v >>>= 7;
  }
  parts.push(v);
  return new Uint8Array(parts);
}

function decodeVarint(buf: Uint8Array, offset: number): { value: number; bytesRead: number } {
  let result = 0;
  let shift = 0;
  let bytesRead = 0;
  let byte: number;
  do {
    if (offset + bytesRead >= buf.length) {
      throw new Error('Varint decode: buffer underflow');
    }
    byte = buf[offset + bytesRead];
    result |= (byte & 0x7F) << shift;
    shift += 7;
    bytesRead++;
    if (bytesRead > 10) {
      throw new Error('Varint decode: too many bytes');
    }
  } while (byte & 0x80);
  return { value: result | 0, bytesRead }; // `| 0` converts to signed int32
}

// --- Proto3 field encoding ---

function encodeField(fieldNumber: number, value: number): Uint8Array {
  if (value === 0) return new Uint8Array(0); // proto3: default values are not serialized
  const tag = encodeVarint((fieldNumber << 3) | 0); // wire type 0 = varint
  const val = encodeVarint(value);
  const result = new Uint8Array(tag.length + val.length);
  result.set(tag, 0);
  result.set(val, tag.length);
  return result;
}

// --- Encode functions ---

export function encodeClickCoordinateReq(x: number, y: number): Uint8Array {
  const f1 = encodeField(1, x);
  const f2 = encodeField(2, y);
  const result = new Uint8Array(f1.length + f2.length);
  result.set(f1, 0);
  result.set(f2, f1.length);
  return result;
}

export function encodeClickCoordinateResp(ret: number): Uint8Array {
  return encodeField(1, ret);
}

// --- Decode functions ---

function decodeFields(buf: Uint8Array): Map<number, number> {
  const fields = new Map<number, number>();
  let offset = 0;
  while (offset < buf.length) {
    const tagResult = decodeVarint(buf, offset);
    offset += tagResult.bytesRead;
    const fieldNumber = tagResult.value >>> 3;
    const wireType = tagResult.value & 0x7;
    if (wireType === 0) {
      // varint
      const valResult = decodeVarint(buf, offset);
      offset += valResult.bytesRead;
      fields.set(fieldNumber, valResult.value);
    } else {
      throw new Error(`Unsupported wire type: ${wireType}`);
    }
  }
  return fields;
}

export function decodeClickCoordinateReq(buf: Uint8Array): { x: number; y: number } {
  const fields = decodeFields(buf);
  return {
    x: fields.get(1) ?? 0,
    y: fields.get(2) ?? 0,
  };
}

export function decodeClickCoordinateResp(buf: Uint8Array): { ret: number } {
  const fields = decodeFields(buf);
  return {
    ret: fields.get(1) ?? 0,
  };
}
