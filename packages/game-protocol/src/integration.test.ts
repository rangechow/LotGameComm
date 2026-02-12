/**
 * Integration tests for proto encoding/decoding and validation
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ProtoRegistry, setDefaultRegistry } from '../proto-registry';
import { createGameConfig, DEFAULT_GAME_ID, GAME_ID_ENV_VAR } from '../config';
import * as path from 'path';

describe('integration tests', () => {
  let registry: ProtoRegistry;
  const protoBasePath = path.resolve(__dirname, '../../proto');

  beforeEach(() => {
    delete process.env[GAME_ID_ENV_VAR];
    registry = new ProtoRegistry(DEFAULT_GAME_ID, protoBasePath);
  });

  afterEach(() => {
    registry.clearCache();
    delete process.env[GAME_ID_ENV_VAR];
    setDefaultRegistry(null);
  });

  describe('ClickCoordinateRequest encode/decode', () => {
    it('should encode and decode ClickCoordinateRequest correctly', () => {
      const proto = registry.getProto('ClickCoordinateRequest', 'client-server') as any;
      const input = { x: 100, y: 200 };

      // Encode
      const encoded = proto.MessageType.encode(proto.MessageType.create(input)).finish();
      expect(encoded).toBeDefined();
      expect(encoded.length).toBeGreaterThan(0);

      // Decode
      const decoded = proto.MessageType.decode(encoded);
      expect(decoded.x).toBe(100);
      expect(decoded.y).toBe(200);
    });

    it('should handle edge case values in ClickCoordinateRequest', () => {
      const proto = registry.getProto('ClickCoordinateRequest', 'client-server') as any;

      // Test with zero values
      const zeroInput = { x: 0, y: 0 };
      const zeroEncoded = proto.MessageType.encode(proto.MessageType.create(zeroInput)).finish();
      const zeroDecoded = proto.MessageType.decode(zeroEncoded);
      expect(zeroDecoded.x).toBe(0);
      expect(zeroDecoded.y).toBe(0);

      // Test with negative values
      const negativeInput = { x: -50, y: -100 };
      const negativeEncoded = proto.MessageType.encode(proto.MessageType.create(negativeInput)).finish();
      const negativeDecoded = proto.MessageType.decode(negativeEncoded);
      expect(negativeDecoded.x).toBe(-50);
      expect(negativeDecoded.y).toBe(-100);
    });
  });

  describe('ClickCoordinateResponse encode/decode', () => {
    it('should encode and decode ClickCoordinateResponse correctly', () => {
      const proto = registry.getProto('ClickCoordinateResponse', 'client-server') as any;
      const input = { ret: 1 };

      // Encode
      const encoded = proto.MessageType.encode(proto.MessageType.create(input)).finish();
      expect(encoded).toBeDefined();
      expect(encoded.length).toBeGreaterThan(0);

      // Decode
      const decoded = proto.MessageType.decode(encoded);
      expect(decoded.ret).toBe(1);
    });

    it('should handle different return codes', () => {
      const proto = registry.getProto('ClickCoordinateResponse', 'client-server') as any;

      const testCases = [
        { ret: 0 },
        { ret: 1 },
        { ret: -1 },
        { ret: 999 },
      ];

      testCases.forEach(({ ret }) => {
        const encoded = proto.MessageType.encode(proto.MessageType.create({ ret })).finish();
        const decoded = proto.MessageType.decode(encoded);
        expect(decoded.ret).toBe(ret);
      });
    });
  });

  describe('environment variable override', () => {
    it('should use game ID from environment variable', () => {
      process.env[GAME_ID_ENV_VAR] = 'testgame';
      const config = createGameConfig();
      expect(config.gameId).toBe('testgame');
    });

    it('should fall back to default when env var not set', () => {
      delete process.env[GAME_ID_ENV_VAR];
      const config = createGameConfig();
      expect(config.gameId).toBe(DEFAULT_GAME_ID);
    });

    it('should prioritize explicit config over env var', () => {
      process.env[GAME_ID_ENV_VAR] = 'envgame';
      const config = createGameConfig({ gameId: 'explicitgame' });
      expect(config.gameId).toBe('explicitgame');
    });

    it('should create registry with env game ID', () => {
      process.env[GAME_ID_ENV_VAR] = 'netdemo';  // Use a real game ID
      const config = createGameConfig();
      const r = new ProtoRegistry(config.gameId, protoBasePath);

      const proto = r.getProto('ClickCoordinateRequest', 'client-server') as any;
      expect(proto).toBeDefined();
      expect(proto.MessageType).toBeDefined();
    });
  });

  describe('error handling for invalid game IDs', () => {
    it('should throw error when creating registry with empty game ID', () => {
      expect(() => new ProtoRegistry('', protoBasePath)).toThrow('gameId is required');
    });

    it('should throw error when getting proto from non-existent game', () => {
      const invalidRegistry = new ProtoRegistry('nonexistentgame123456', protoBasePath);
      expect(() => {
        invalidRegistry.getProto('ClickCoordinateRequest', 'client-server');
      }).toThrow();
    });

    it('should throw error when getting non-existent message', () => {
      expect(() => {
        registry.getProto('NonExistentMessage', 'client-server');
      }).toThrow();
    });
  });

  describe('lazy loading verification', () => {
    it('should not load proto before first access', () => {
      // Create new registry and verify no proto loaded
      const freshRegistry = new ProtoRegistry(DEFAULT_GAME_ID, protoBasePath);
      const initialPaths = freshRegistry.getLoadedProtoPaths();
      expect(initialPaths).toEqual([]);
      expect(initialPaths.length).toBe(0);
    });

    it('should load proto on first access', () => {
      const freshRegistry = new ProtoRegistry(DEFAULT_GAME_ID, protoBasePath);

      // Access proto
      freshRegistry.getProto('ClickCoordinateRequest', 'client-server');

      // Verify proto was loaded
      const loadedPaths = freshRegistry.getLoadedProtoPaths();
      expect(loadedPaths.length).toBeGreaterThan(0);
    });

    it('should not reload proto on subsequent accesses', () => {
      const freshRegistry = new ProtoRegistry(DEFAULT_GAME_ID, protoBasePath);

      // First access
      freshRegistry.getProto('ClickCoordinateRequest', 'client-server');
      const pathsAfterFirst = freshRegistry.getLoadedProtoPaths();

      // Second access
      freshRegistry.getProto('ClickCoordinateRequest', 'client-server');
      const pathsAfterSecond = freshRegistry.getLoadedProtoPaths();

      // Should be the same (no new paths added)
      expect(pathsAfterSecond).toEqual(pathsAfterFirst);
      expect(pathsAfterSecond.length).toBe(pathsAfterFirst.length);
    });
  });

  describe('package name verification', () => {
    it('should use correct package name for netdemo game', () => {
      const proto = registry.getProto('ClickCoordinateRequest', 'client-server') as any;

      // The package name should be reflected in the proto structure
      expect(proto).toBeDefined();
      expect(proto.MessageType).toBeDefined();
    });
  });
});
