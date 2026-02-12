# Proto Directory Structure

This directory contains Protocol Buffer definitions organized by game and communication category.

## Structure

```
proto/
└── apps/
    └── {game-name}/
        ├── client-server/  # Proto messages for client-server communication
        └── internal/       # Proto messages for server internal communication
```

## Categories

### client-server
Contains Protocol Buffer message definitions used for communication between the client and server.

### internal
Contains Protocol Buffer message definitions used for internal server communication (e.g., between microservices).

## Package Naming

Each proto file should use a package name that includes the game context to prevent naming conflicts:
- Format: `{game}msg` (e.g., `netdemomsg`, `game2msg`)
- Or: `{game}.{category}` (e.g., `netdemo.clientserver`, `netdemo.internal`)

## Usage

Proto files are loaded and managed by the ProtoRegistry class, which supports:
- Game-based proto lookup
- Category-based filtering (client-server vs internal)
- Lazy loading and caching
- Cross-category references (internal can reference client-server definitions)

## Adding a New Game

1. Create a new directory: `apps/{game-name}/`
2. Create subdirectories: `client-server/` and `internal/`
3. Add proto files with appropriate package names
4. Use the game ID in client/server configuration to load the correct protos
