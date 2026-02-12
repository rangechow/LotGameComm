# Migration Guide

## Overview

The game-protocol package has been reorganized to support multiple games with hierarchical proto structure. This guide helps you migrate your existing projects.

## What Changed

### Before
- Flat proto structure: `proto/messages.proto`
- Single package name: `gamemsg`
- Proto files located in each project (client, server)

### After
- Hierarchical proto structure: `proto/apps/{gameId}/{category}/messages.proto`
- Game-specific package names: `{gameId}msg` (e.g., `netdemomsg`)
- Centralized proto in game-shared
- ProtoRegistry for game-based proto lookup

## Migration Steps

### 1. Update Server Configuration (`easy_server`)

#### Create or update `packages/protocol/src/config.ts`:

```typescript
export const DEFAULT_GAME_ID = 'yourgame';  // Change to your game ID
export const GAME_ID_ENV_VAR = 'GAME_ID';

export function getGameId(): string {
  // Check environment variable
  if (process.env[GAME_ID_ENV_VAR]) {
    return process.env[GAME_ID_ENV_VAR]!;
  }

  // Return default
  return DEFAULT_GAME_ID;
}

export function getPackageName(): string {
  return `${getGameId()}msg`;
}

export function getProtoPath(category: 'client-server' | 'internal' = 'client-server'): string {
  const gameId = getGameId();
  const categoryPath = category === 'client-server' ? 'client-server' : 'internal';
  return `../proto/apps/${gameId}/${categoryPath}/messages.proto`;
}
```

#### Update `packages/protocol/src/proto.ts`:

```typescript
import { getPackageName, getProtoPath } from './config';

function getRoot(): protobuf.Root {
  if (!root) {
    const protoPath = path.resolve(__dirname, getProtoPath('client-server'));
    root = protobuf.loadSync(protoPath);
  }
  return root;
}

export function encodeProto(messageName: string, obj: Record<string, unknown>): Buffer {
  const packageName = getPackageName();
  const MessageType = getRoot().lookupType(`${packageName}.${messageName}`);
  // ... rest of encoding logic
}
```

### 2. Update Client Configuration (`NetDemo`)

#### Create `assets/scripts/config/game.config.ts`:

```typescript
import type { GameConfig } from '@rangechow/game-protocol';

export const GAME_CONFIG: GameConfig = {
  gameId: 'netdemo',  // Your game ID
};

export function initializeGameProtoRegistry(): void {
  import('@rangechow/game-protocol/src/proto-helper.js').then(({ initializeProtoRegistry }) => {
    initializeProtoRegistry(GAME_CONFIG);
    console.log('[GameConfig] ProtoRegistry initialized with gameId:', GAME_CONFIG.gameId);
  });
}
```

#### Update `assets/scripts/main.ts`:

```typescript
import { initializeGameProtoRegistry } from './config/game.config';

onLoad() {
  // Initialize game configuration including ProtoRegistry
  initializeGameProtoRegistry();
  this.initializeNetworkModule();
}
```

### 3. Update Proto Files in game-shared

Move your proto files to the new structure:

```bash
# Create game directory
mkdir -p game-shared/packages/game-protocol/proto/apps/{yourgame}/client-server

# Move proto file
mv game-shared/packages/game-protocol/proto/messages.proto \
   game-shared/packages/game-protocol/proto/apps/{yourgame}/client-server/messages.proto

# Optional: Create internal directory for server internal proto
mkdir -p game-shared/packages/game-protocol/proto/apps/{yourgame}/internal
```

### 4. Update Package Name in Proto Files

Edit your proto file to use the new package name:

```protobuf
syntax = "proto3";
package {yourgame}msg;  // Change from "gamemsg" to yourgamemsg

message YourMessage {
  // message fields
}
```

### 5. Remove Duplicate Proto Files

Delete proto files that were previously in individual projects:

```bash
# Server
rm -rf easy_server/packages/protocol/proto/

# Client (if any)
rm -rf NetDemo/assets/scripts/proto/
```

## Testing

After migration, verify:

1. **Server starts successfully** without proto errors
2. **Client connects** to the server
3. **Messages encode/decode** correctly:
   ```typescript
   // Test encoding
   const proto = getProtoRegistry().getProto('YourMessage', 'client-server');
   const encoded = proto.MessageType.encode(proto.MessageType.create({ ... })).finish();

   // Test decoding
   const decoded = proto.MessageType.decode(encoded);
   ```

4. **Environment variable override** works:
   ```bash
   GAME_ID=yourgame npm start  # Server
   GAME_ID=yourgame npm run dev  # Client build
   ```

## Breaking Changes

- **Package name changed** from `gamemsg` to `{gameId}msg`
- **Proto file location changed** to hierarchical structure
- **Direct proto loading** removed in favor of ProtoRegistry

## Backward Compatibility

The `encodeProto` and `decodeProto` helpers in `proto-helper.ts` are still available but now use ProtoRegistry internally. Old code should continue to work with minimal changes.

## Common Issues

### Error: "Game ID is required"

**Cause**: Empty or undefined game ID

**Fix**: Ensure your game config has a valid `gameId`:

```typescript
export const GAME_CONFIG: GameConfig = {
  gameId: 'mygame',  // Not empty
};
```

### Error: "Proto not found for game: xxx"

**Cause**: Proto files not found in the new directory structure

**Fix**: Verify proto files exist at `proto/apps/{gameId}/client-server/messages.proto`

### Error: "Type not found: gamemsg.XXX"

**Cause**: Old package name in code

**Fix**: Update package references from `gamemsg.XXX` to `{gameId}msg.XXX` or rely on ProtoRegistry to handle package names automatically

## Getting Help

If you encounter issues:

1. Check the [README](./README.md) for proto structure details
2. Review the [README.md](./packages/game-protocol/proto/README.md) in the proto directory
3. Verify your `GAME_ID` environment variable
4. Check proto file syntax with `protoc`:
   ```bash
   protoc --proto_path=. proto/apps/{gameId}/client-server/messages.proto
   ```
