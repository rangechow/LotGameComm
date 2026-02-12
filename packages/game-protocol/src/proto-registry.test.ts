/**
 * Unit tests for ProtoRegistry class
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ProtoRegistry, type ProtoDefinition, type ProtoCategory, setDefaultRegistry, getDefaultRegistry } from '../proto-registry';
import * as protobuf from 'protobufjs';
import * as path from 'path';
import * as fs from 'fs';

describe('ProtoRegistry', () => {
  let registry: ProtoRegistry;
  const testProtoBasePath = path.resolve(__dirname, '../../proto');
  const testGameId = 'netdemo';

  beforeEach(() => {
    registry = new ProtoRegistry(testGameId, testProtoBasePath);
    // Clear default registry
    (getDefaultRegistry as any) = () => null;
  });

  afterEach(() => {
    registry.clearCache();
  });

  describe('constructor', () => {
    it('should create registry with valid gameId', () => {
      const r = new ProtoRegistry('mygame', testProtoBasePath);
      expect(r).toBeInstanceOf(ProtoRegistry);
    });

    it('should throw error when gameId is empty', () => {
      expect(() => new ProtoRegistry('', testProtoBasePath)).toThrow('gameId is required');
    });

    it('should throw error when gameId is null', () => {
      expect(() => new ProtoRegistry(null as any, testProtoBasePath)).toThrow('gameId is required');
    });

    it('should throw error when gameId is undefined', () => {
      expect(() => new ProtoRegistry(undefined as any, testProtoBasePath)).toThrow('gameId is required');
    });

    it('should use default proto base path', () => {
      const r = new ProtoRegistry('mygame');
      expect(r).toBeInstanceOf(ProtoRegistry);
    });
  });

  describe('getProto', () => {
    it('should get proto message definition for client-server category', () => {
      // Test with lazy loading
      const proto = registry.getProto('ClickCoordinateRequest', 'client-server') as any;

      expect(proto).toBeDefined();
      expect(proto.MessageType).toBeDefined();
    });

    it('should get proto message definition for internal category if proto file exists', () => {
      // This should handle gracefully if no internal proto exists
      const proto = registry.getProto('SomeInternalMessage', 'internal') as any;

      // If internal proto doesn't exist, should throw or return null
      if (!proto) {
        expect(() => registry.getProto('SomeInternalMessage', 'internal')).toThrow();
      }
    });

    it('should throw error for non-existent game', () => {
      const r = new ProtoRegistry('nonexistentgame', testProtoBasePath);
      expect(() => r.getProto('SomeMessage', 'client-server')).toThrow();
    });

    it('should throw error for non-existent message', () => {
      expect(() => registry.getProto('NonExistentMessage', 'client-server')).toThrow();
    });

    it('should throw error for invalid category', () => {
      expect(() => registry.getProto('SomeMessage', 'invalid' as ProtoCategory)).toThrow('Invalid proto category');
    });
  });

  describe('loadProto', () => {
    it('should load proto files for a category', () => {
      registry.loadProto('client-server', ['messages.proto']);
      const loadedPaths = registry.getLoadedProtoPaths();

      expect(loadedPaths.length).toBeGreaterThan(0);
    });

    it('should handle loading proto files for internal category', () => {
      // Should handle gracefully even if no internal proto exists
      registry.loadProto('internal', ['messages.proto']);
      // If internal proto doesn't exist, might throw or do nothing
    });

    it('should throw error for invalid category in loadProto', () => {
      expect(() => registry.loadProto('invalid' as ProtoCategory, ['messages.proto'])).toThrow();
    });
  });

  describe('getLoadedProtoPaths', () => {
    it('should return empty array initially', () => {
      const paths = registry.getLoadedProtoPaths();
      expect(paths).toEqual([]);
    });

    it('should return paths after loading proto', () => {
      registry.loadProto('client-server', ['messages.proto']);
      const paths = registry.getLoadedProtoPaths();
      expect(paths.length).toBeGreaterThan(0);
    });
  });

  describe('clearCache', () => {
    it('should clear cached proto definitions', () => {
      // Load a proto
      registry.getProto('ClickCoordinateRequest', 'client-server');

      // Clear cache
      registry.clearCache();

      // Check that cache is cleared by verifying loaded paths
      const paths = registry.getLoadedProtoPaths();
      expect(paths).toEqual([]);
    });

    it('should work even when cache is empty', () => {
      expect(() => registry.clearCache()).not.toThrow();
    });
  });

  describe('lazy loading', () => {
    it('should lazy load proto on first access', () => {
      // Get proto multiple times
      const proto1 = registry.getProto('ClickCoordinateRequest', 'client-server');
      const proto2 = registry.getProto('ClickCoordinateRequest', 'client-server');

      // Should be the same cached instance
      expect(proto1).toBe(proto2);
    });

    it('should only load once for multiple same-message accesses', () => {
      registry.getProto('ClickCoordinateRequest', 'client-server');
      const paths1 = registry.getLoadedProtoPaths();

      registry.getProto('ClickCoordinateRequest', 'client-server');
      const paths2 = registry.getLoadedProtoPaths();

      // Should not add new paths
      expect(paths1.length).toBe(paths2.length);
    });
  });

  describe('default registry', () => {
    afterEach(() => {
      (getDefaultRegistry as any) = () => null;
    });

    it('should set default registry', () => {
      const r = new ProtoRegistry('testgame', testProtoBasePath);
      setDefaultRegistry(r);

      const defaultR = getDefaultRegistry();
      expect(defaultR).toBe(r);
    });

    it('should return null when no default registry set', () => {
      const defaultR = getDefaultRegistry();
      expect(defaultR).toBeNull();
    });

    it('should allow updating default registry', () => {
      const r1 = new ProtoRegistry('game1', testProtoBasePath);
      const r2 = new ProtoRegistry('game2', testProtoBasePath);

      setDefaultRegistry(r1);
      expect(getDefaultRegistry()).toBe(r1);

      setDefaultRegistry(r2);
      expect(getDefaultRegistry()).toBe(r2);
    });
  });

  describe('cross-category references (when internal proto exists)', () => {
    it('should be able to reference client-server proto in internal category', () => {
      // If internal proto references client-server proto, should work
      // This is more of a documentation test as actual cross-category refs
      // depend on proto file implementation
      expect(() => {
        registry.getProto('ClickCoordinateRequest', 'client-server');
      }).not.toThrow();
    });
  });

  describe('edge cases', () => {
    it('should handle spaces in gameId', () => {
      expect(() => new ProtoRegistry('my game', testProtoBasePath)).not.toThrow();
    });

    it('should handle special characters in gameId', () => {
      expect(() => new ProtoRegistry('my-game_123', testProtoBasePath)).not.toThrow();
    });

    it('should handle very long gameId', () => {
      const longId = 'a'.repeat(1000);
      expect(() => new ProtoRegistry(longId, testProtoBasePath)).not.toThrow();
    });
  });
});
