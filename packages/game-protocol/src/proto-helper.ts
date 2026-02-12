/**
 * Protobuf registry initialization helpers
 *
 * Uses protobufjs library for true protobuf encoding/decoding
 *
 * For message encoding/decoding, use message-sender and message-receiver modules.
 */

import { ProtoRegistry, setDefaultRegistry } from './proto-registry.js';
import { createGameConfig, type GameConfig } from './config.js';

// ---- ProtoRegistry Integration ----

let registryInstance: ProtoRegistry | null = null;

/**
 * Initialize the ProtoRegistry with game configuration
 * This should be called once at application startup
 *
 * @param config - Game configuration with gameId
 * @returns The initialized ProtoRegistry instance
 */
export function initializeProtoRegistry(config?: Partial<GameConfig>): ProtoRegistry {
    const gameConfig = createGameConfig(config);
    registryInstance = new ProtoRegistry(gameConfig.gameId);
    setDefaultRegistry(registryInstance);
    return registryInstance;
}

/**
 * Get the current ProtoRegistry instance
 * Will attempt to initialize with default config if not already initialized
 *
 * @returns ProtoRegistry instance
 * @throws Error if registry cannot be initialized
 */
export function getProtoRegistry(): ProtoRegistry {
    if (!registryInstance) {
        // Auto-initialize with default config
        registryInstance = initializeProtoRegistry();
    }
    return registryInstance;
}
