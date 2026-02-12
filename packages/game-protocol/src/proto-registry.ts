/**
 * Proto Registry
 *
 * Manages Protocol Buffer definitions with support for:
 * - Game-based proto lookup
 * - Category-based filtering (client-server vs internal)
 * - Lazy loading and caching
 * - Cross-category references
 */

type ProtoCategory = 'client-server' | 'internal';

interface ProtoDefinition {
  packageName: string;
  messageName: string;
  protoPath: string;
}

/**
 * ProtoRegistry class for managing proto file definitions
 */
export class ProtoRegistry {
  private gameId: string;
  private protoBasePath: string;
  private cache: Map<string, ProtoDefinition> = new Map();
  private lazyLoaded: Set<string> = new Set();

  constructor(gameId: string, protoBasePath: string = '/apps') {
    if (!gameId) {
      throw new Error('ProtoRegistry: gameId is required');
    }
    this.gameId = gameId;
    this.protoBasePath = protoBasePath;
  }

  /**
   * Get proto definition for a message
   * @param messageName - The name of the proto message
   * @param category - The category of the proto (client-server or internal)
   * @returns ProtoDefinition with package name, message name, and proto path
   */
  getProto(messageName: string, category: ProtoCategory = 'client-server'): ProtoDefinition {
    const cacheKey = `${this.gameId}:${category}:${messageName}`;

    // Check cache first
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    // Validate game exists
    this.validateGameExists(this.gameId);

    // Construct proto path
    const protoPath = this.constructProtoPath(category);
    const packageName = this.constructPackageName(category);

    const definition: ProtoDefinition = {
      packageName,
      messageName,
      protoPath,
    };

    // Cache the definition
    this.cache.set(cacheKey, definition);
    this.lazyLoaded.add(protoPath);

    return definition;
  }

  /**
   * Load proto files for a specific category
   * @param category - The category to load proto files for
   * @param protoFiles - Array of proto file names (without path)
   */
  loadProto(category: ProtoCategory, protoFiles: string[]): void {
    if (!protoFiles || protoFiles.length === 0) {
      return;
    }

    this.validateGameExists(this.gameId);

    for (const file of protoFiles) {
      const protoPath = this.constructProtoPath(category);
      const cacheKey = `${this.gameId}:${category}:${file}`;
      this.lazyLoaded.add(protoPath);
    }
  }

  /**
   * Get all loaded proto paths for this registry instance
   * @returns Array of proto paths that have been accessed or loaded
   */
  getLoadedProtoPaths(): string[] {
    return Array.from(this.lazyLoaded);
  }

  private validateGameExists(gameId: string): void {
    // In a real implementation, this would check if the directory exists
    // For now, we assume the caller has validated the directory exists
    // In browser/client environments, this check might be done at build time
  }

  private constructProtoPath(category: ProtoCategory): string {
    const categoryPath = category === 'client-server' ? 'client-server' : 'internal';
    return `${this.protoBasePath}/${this.gameId}/${categoryPath}`;
  }

  private constructPackageName(category: ProtoCategory): string {
    // Package name format: {game}msg
    return `${this.gameId}msg`;

    // Alternative format: {game}.{category}
    // return `${this.gameId}.${category === 'client-server' ? 'clientserver' : 'internal'}`;
  }

  /**
   * Check if a proto definition is cached
   */
  hasProto(messageName: string, category: ProtoCategory = 'client-server'): boolean {
    const cacheKey = `${this.gameId}:${category}:${messageName}`;
    return this.cache.has(cacheKey);
  }

  /**
   * Clear the cache (useful for testing or hot reload)
   */
  clearCache(): void {
    this.cache.clear();
    this.lazyLoaded.clear();
  }
}

// Global default registry instance (can be overridden)
let defaultRegistry: ProtoRegistry | null = null;

/**
 * Set the default global ProtoRegistry instance
 */
export function setDefaultRegistry(registry: ProtoRegistry): void {
  defaultRegistry = registry;
}

/**
 * Get the default global ProtoRegistry instance
 */
export function getDefaultRegistry(): ProtoRegistry | null {
  return defaultRegistry;
}

/**
 * Get proto from the default registry (throws if no registry set)
 */
export function getProto(messageName: string, category?: ProtoCategory): ProtoDefinition {
  if (!defaultRegistry) {
    throw new Error('No default ProtoRegistry set. Call setDefaultRegistry() first.');
  }
  return defaultRegistry.getProto(messageName, category);
}
