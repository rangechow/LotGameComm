# Contributing

## Development Workflow

### Prerequisites
- Node.js >= 18.0.0
- pnpm >= 8.0.0

### Getting Started
```bash
pnpm install
pnpm build
```

### Local Development
Use npm link:
```bash
cd packages/game-protocol
pnpm run dev
```

### Publishing
Push a tag to trigger automatic release:
```bash
git tag v0.2.0
git push origin v0.2.0
```

## Code Style
- Use TypeScript
- Add JSDoc comments
- Export only public APIs