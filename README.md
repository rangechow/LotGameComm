# game-shared

Shared packages for game development (client and server).

## Packages

- `@rangechow/game-protocol` - Network protocol type definitions
- `@rangechow/game-events` - Event system with type-safe EventEmitter

## Game Protocol

### Proto Directory Structure

The proto files are organized hierarchically under `packages/game-protocol/proto/`:

```
proto/
├── apps/
│   └── {gameId}/              # Game-specific directory (e.g., netdemo)
│       ├── client-server/     # Proto for client-server communication
│       │   └── messages.proto
│       └── internal/          # Proto for server internal communication
│           └── messages.proto
└── README.md                  # This README

```

### Package Naming Convention

Proto package names follow the pattern: `{gameId}msg`

- `netdemo` game → package name: `netdemomsg`
- `mygame` game → package name: `mygamemsg`

### Using ProtoRegistry

```typescript
import { initializeProtoRegistry, getProtoRegistry, encodeProto, decodeProto } from '@rangechow/game-protocol';

// Initialize with your game config
initializeProtoRegistry({ gameId: 'netdemo' });

// Get proto definition
const registry = getProtoRegistry();
const proto = registry.getProto('ClickCoordinateRequest', 'client-server');

// Encode/decode messages
const input = { x: 100, y: 200 };
const encoded = proto.MessageType.encode(proto.MessageType.create(input)).finish();
const decoded = proto.MessageType.decode(encoded);
```

### Configuration

Game ID can be configured via:

1. **Explicit config**: Pass `{ gameId: 'mygame' }` to `initializeProtoRegistry()`
2. **Environment variable**: Set `GAME_ID` environment variable
3. **Default value**: Falls back to `DEFAULT_GAME_ID` (currently `netdemo`)

### Cross-Category References

Server internal proto can reference client-server proto messages. This allows internal messages to reuse common data structures defined in the client-server proto.

### Install from GitHub Packages

```bash
npm install @rangechow/game-protocol --registry=https://npm.pkg.github.com
```

### Local Development

Use pnpm link for local development:

```bash
# Terminal 1: Watch mode in protocol package
cd packages/game-protocol
npm run dev  # or pnpm dev if pnpm is installed

# Terminal 2: Link to client project
cd /path/to/client-project
npm link ../game-shared/packages/game-protocol
```

## Publishing

Create and push a version tag to trigger automatic release:

```bash
git tag v0.1.0
git push origin v0.1.0
```
See AUTHENTICATION.md, CONTRIBUTING.md, and CHANGELOG.md for details.
