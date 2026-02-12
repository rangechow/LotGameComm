/**
 * Unit tests for game-protocol configuration module
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  DEFAULT_GAME_ID,
  GAME_ID_ENV_VAR,
  createGameConfig,
  validateGameId,
  resolveGameConfig,
  type GameConfig
} from '../config';

describe('config', () => {
  beforeEach(() => {
    // Clear environment variable in each test
    delete process.env[GAME_ID_ENV_VAR];
  });

  afterEach(() => {
    // Clean up after each test
    delete process.env[GAME_ID_ENV_VAR];
  });

  describe('DEFAULT_GAME_ID', () => {
    it('should have default game ID as "netdemo"', () => {
      expect(DEFAULT_GAME_ID).toBe('netdemo');
    });
  });

  describe('GAME_ID_ENV_VAR', () => {
    it('should be "GAME_ID"', () => {
      expect(GAME_ID_ENV_VAR).toBe('GAME_ID');
    });
  });

  describe('validateGameId', () => {
    it('should accept valid game IDs', () => {
      expect(() => validateGameId('netdemo')).not.toThrow();
      expect(() => validateGameId('game1')).not.toThrow();
      expect(() => validateGameId('my_cool_game')).not.toThrow();
      expect(() => validateGameId('test123')).not.toThrow();
    });

    it('should throw error for empty game ID', () => {
      expect(() => validateGameId('')).toThrow('Game ID cannot be empty');
    });

    it('should throw error for whitespace-only game ID', () => {
      expect(() => validateGameId('   ')).toThrow('Game ID cannot be empty');
    });

    it('should trim whitespace from game ID', () => {
      expect(() => validateGameId('  netdemo  ')).not.toThrow();
    });
  });

  describe('createGameConfig', () => {
    it('should create config with provided gameId', () => {
      const config = createGameConfig({ gameId: 'mygame' });
      expect(config.gameId).toBe('mygame');
    });

    it('should use default game ID when no config provided', () => {
      const config = createGameConfig();
      expect(config.gameId).toBe(DEFAULT_GAME_ID);
    });

    it('should use environment variable when set', () => {
      process.env[GAME_ID_ENV_VAR] = 'env_game';
      const config = createGameConfig();
      expect(config.gameId).toBe('env_game');
    });

    it('should prioritize explicit gameId over environment variable', () => {
      process.env[GAME_ID_ENV_VAR] = 'env_game';
      const config = createGameConfig({ gameId: 'explicit_game' });
      expect(config.gameId).toBe('explicit_game');
    });

    it('should throw error for invalid gameId', () => {
      expect(() => createGameConfig({ gameId: '' })).toThrow();
    });
  });

  describe('resolveGameConfig', () => {
    it('should resolve config with provided gameId', () => {
      const config = resolveGameConfig({ gameId: 'mygame' });
      expect(config.gameId).toBe('mygame');
    });

    it('should use default game ID when no config provided', () => {
      const config = resolveGameConfig();
      expect(config.gameId).toBe(DEFAULT_GAME_ID);
    });

    it('should use environment variable when set', () => {
      process.env[GAME_ID_ENV_VAR] = 'env_game';
      const config = resolveGameConfig();
      expect(config.gameId).toBe('env_game');
    });

    it('should prioritize explicit gameId over environment variable', () => {
      process.env[GAME_ID_ENV_VAR] = 'env_game';
      const config = resolveGameConfig({ gameId: 'explicit_game' });
      expect(config.gameId).toBe('explicit_game');
    });

    it('should throw error for invalid gameId', () => {
      expect(() => resolveGameConfig({ gameId: '' })).toThrow();
    });
  });

  describe('integration tests', () => {
    it('should work with complete workflow', () => {
      // Set environment variable
      process.env[GAME_ID_ENV_VAR] = 'testgame';

      // Create config
      const config = createGameConfig();

      // Verify
      expect(config.gameId).toBe('testgame');

      // Validate
      expect(() => validateGameId(config.gameId)).not.toThrow();
    });

    it('should handle multiple config creations', () => {
      const config1 = createGameConfig({ gameId: 'game1' });
      const config2 = createGameConfig({ gameId: 'game2' });

      expect(config1.gameId).toBe('game1');
      expect(config2.gameId).toBe('game2');
    });
  });
});
