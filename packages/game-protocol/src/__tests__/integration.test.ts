/**
 * Integration tests for protobuf-es encoding/decoding and protocol registry
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { create, toBinary, fromBinary } from '@bufbuild/protobuf';
import {
  ClickCoordinateRequestSchema,
  ClickCoordinateResponseSchema,
  MultiplyRequestSchema,
  MultiplyResponseSchema,
  TextRequestSchema,
  TextResponseSchema,
} from '../proto/generated/apps/netdemo/client-server/messages_pb';
import type {
  ClickCoordinateRequest,
  ClickCoordinateResponse,
  TextRequest,
  MultiplyRequest,
  MultiplyResponse,
} from '../proto/generated/apps/netdemo/client-server/messages_pb';
import {
  initializeProtocolRegistry,
  getBinding,
  getBindingByMsgCmd,
  getAllBindings,
  getBindingCount,
} from '../protocol-registry';
import { createMsg, sendMsg, sendByName } from '../message-sender';
import { WsMsgCmd } from '../msg-types';
import { decodeWsFrame } from '../ws-codec';

describe('protobuf-es integration tests', () => {
  beforeEach(() => {
    initializeProtocolRegistry({ gameId: 'netdemo' });
  });

  describe('protobuf-es create / toBinary / fromBinary', () => {
    it('should create and serialize TextRequest', () => {
      const msg: TextRequest = create(TextRequestSchema, { text: 'hello' });
      expect(msg.text).toBe('hello');

      const bytes = toBinary(TextRequestSchema, msg);
      expect(bytes).toBeDefined();
      expect(bytes.length).toBeGreaterThan(0);

      const decoded: TextRequest = fromBinary(TextRequestSchema, bytes);
      expect(decoded.text).toBe('hello');
    });

    it('should encode and decode ClickCoordinateRequest', () => {
      const msg: ClickCoordinateRequest = create(ClickCoordinateRequestSchema, { x: 100, y: 200 });
      expect(msg.x).toBe(100);
      expect(msg.y).toBe(200);

      const bytes = toBinary(ClickCoordinateRequestSchema, msg);
      const decoded: ClickCoordinateRequest = fromBinary(ClickCoordinateRequestSchema, bytes);
      expect(decoded.x).toBe(100);
      expect(decoded.y).toBe(200);
    });

    it('should handle edge case values in ClickCoordinateRequest', () => {
      // Zero values
      const zeroMsg = create(ClickCoordinateRequestSchema, { x: 0, y: 0 });
      const zeroBytes = toBinary(ClickCoordinateRequestSchema, zeroMsg);
      const zeroDecoded = fromBinary(ClickCoordinateRequestSchema, zeroBytes);
      expect(zeroDecoded.x).toBe(0);
      expect(zeroDecoded.y).toBe(0);

      // Negative values
      const negMsg = create(ClickCoordinateRequestSchema, { x: -50, y: -100 });
      const negBytes = toBinary(ClickCoordinateRequestSchema, negMsg);
      const negDecoded = fromBinary(ClickCoordinateRequestSchema, negBytes);
      expect(negDecoded.x).toBe(-50);
      expect(negDecoded.y).toBe(-100);
    });

    it('should encode and decode ClickCoordinateResponse', () => {
      const testCases = [0, 1, -1, 999];
      for (const ret of testCases) {
        const msg: ClickCoordinateResponse = create(ClickCoordinateResponseSchema, { ret });
        const bytes = toBinary(ClickCoordinateResponseSchema, msg);
        const decoded = fromBinary(ClickCoordinateResponseSchema, bytes);
        expect(decoded.ret).toBe(ret);
      }
    });

    it('should encode and decode MultiplyRequest/Response', () => {
      const req: MultiplyRequest = create(MultiplyRequestSchema, { value: 42 });
      const reqBytes = toBinary(MultiplyRequestSchema, req);
      const reqDecoded = fromBinary(MultiplyRequestSchema, reqBytes);
      expect(reqDecoded.value).toBe(42);

      const resp: MultiplyResponse = create(MultiplyResponseSchema, { result: 84 });
      const respBytes = toBinary(MultiplyResponseSchema, resp);
      const respDecoded = fromBinary(MultiplyResponseSchema, respBytes);
      expect(respDecoded.result).toBe(84);
    });
  });

  describe('protocol registry', () => {
    it('should initialize with all bindings', () => {
      expect(getBindingCount()).toBe(6);
    });

    it('should find binding by message name', () => {
      const binding = getBinding('TextRequest');
      expect(binding).toBeDefined();
      expect(binding!.messageName).toBe('TextRequest');
      expect(binding!.msgCmd).toBe(WsMsgCmd.TEXT_REQ);
      expect(binding!.schema).toBeDefined();
    });

    it('should find binding by msgCmd', () => {
      const binding = getBindingByMsgCmd(WsMsgCmd.CLICK_COORDINATE_REQ);
      expect(binding).toBeDefined();
      expect(binding!.messageName).toBe('ClickCoordinateRequest');
    });

    it('should list all bindings', () => {
      const all = getAllBindings();
      expect(all.length).toBe(6);
      const names = all.map(b => b.messageName).sort();
      expect(names).toEqual([
        'ClickCoordinateRequest',
        'ClickCoordinateResponse',
        'MultiplyRequest',
        'MultiplyResponse',
        'TextRequest',
        'TextResponse',
      ]);
    });
  });

  describe('message sender', () => {
    it('should create typed message with createMsg', () => {
      const msg = createMsg(TextRequestSchema, { text: 'test' });
      expect(msg.text).toBe('test');
    });

    it('should send message with sendMsg (强类型)', () => {
      const frame = sendMsg(TextRequestSchema, create(TextRequestSchema, { text: 'hello' }));
      expect(frame).toBeInstanceOf(Uint8Array);
      expect(frame.length).toBeGreaterThan(16); // header + body

      // 解码 WS frame 验证
      const decoded = decodeWsFrame(frame);
      expect(decoded.msgCmd).toBe(WsMsgCmd.TEXT_REQ);
      const payload = fromBinary(TextRequestSchema, decoded.body);
      expect(payload.text).toBe('hello');
    });

    it('should send message with sendByName', () => {
      const frame = sendByName('ClickCoordinateRequest', { x: 10, y: 20 });
      expect(frame).toBeInstanceOf(Uint8Array);

      const decoded = decodeWsFrame(frame);
      expect(decoded.msgCmd).toBe(WsMsgCmd.CLICK_COORDINATE_REQ);
      const payload = fromBinary(ClickCoordinateRequestSchema, decoded.body);
      expect(payload.x).toBe(10);
      expect(payload.y).toBe(20);
    });
  });
});
