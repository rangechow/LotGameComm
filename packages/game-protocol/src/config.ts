/**
 * Game Configuration
 *
 * Manages game-related configuration including game ID for proto registry.
 */

/**
 * Game configuration interface
 */
export interface GameConfig {
  /** Unique identifier for the game (e.g., "netdemo", "game2") */
  gameId: string;
}

/**
 * Default game ID used when no configuration is provided
 */
export const DEFAULT_GAME_ID = 'netdemo';

/**
 * Environment variable name for overriding game ID
 */
export const GAME_ID_ENV_VAR = 'GAME_ID';

/**
 * Parse game configuration from various sources
 * Priority:
 * 1. Explicit config parameter
 * 2. Environment variable GAME_ID (Node.js only)
 * 3. Default game ID
 *
 * @param config - Optional explicit configuration
 * @returns Resolved game configuration
 */
export function resolveGameConfig(config?: Partial<GameConfig>): GameConfig {
  let gameId: string;

  // Priority 1: Explicit config
  if (config?.gameId) {
    gameId = config.gameId;
  }
  // Priority 2: Environment variable (Node.js only)
  else if (typeof window === 'undefined' && typeof process !== 'undefined' && process?.env?.[GAME_ID_ENV_VAR]) {
    gameId = process.env[GAME_ID_ENV_VAR]!;
  }
  // Priority 3: Default
  else {
    gameId = DEFAULT_GAME_ID;
  }

  return { gameId };
}

/**
 * Validate game ID
 * @param gameId - The game ID to validate
 * @throws Error if game ID is invalid
 */
export function validateGameId(gameId: string): void {
  if (!gameId || typeof gameId !== 'string') {
    throw new Error(`Invalid game ID: "${gameId}". Game ID must be a non-empty string.`);
  }

  // Basic validation: only allow alphanumeric, hyphens, and underscores
  if (!/^[a-zA-Z0-9_-]+$/.test(gameId)) {
    throw new Error(
      `Invalid game ID: "${gameId}". Game ID can only contain letters, numbers, hyphens, and underscores.`
    );
  }

  // Additional check: prevent directory traversal
  if (gameId.includes('..') || gameId.includes('/') || gameId.includes('\\')) {
    throw new Error(`Invalid game ID: "${gameId}". Game ID cannot contain path separators.`);
  }
}

/**
 * Create a validated game configuration
 * @param config - Configuration to validate
 * @returns Validated game configuration
 * @throws Error if configuration is invalid
 */
export function createGameConfig(config: Partial<GameConfig> = {}): GameConfig {
  const resolved = resolveGameConfig(config);
  validateGameId(resolved.gameId);
  return resolved;
}
