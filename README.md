# game-shared

Shared packages for game development (client and server).

## Packages

- `@rangechow/game-protocol` - Network protocol type definitions
- `@rangechow/game-events` - Event system with type-safe EventEmitter

## Usage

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
