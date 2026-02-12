# @rangechow/game-events

A type-safe event system for game applications, providing EventEmitter functionality with TypeScript support.

## Installation

```bash
npm install @rangechow/game-events --registry=https://npm.pkg.github.com
```

## Features

- Type-safe event emission and handling
- EventCallback and IEventBus interfaces
- Once-time event listeners support
- Event removal capabilities
- Wildcard event pattern support

## Usage

```typescript
import { EventEmitter } from '@rangechow/game-events';

const emitter = new EventEmitter();

// Subscribe to events
emitter.on('player:join', (playerId: string) => {
  console.log(`Player ${playerId} joined`);
});

// Emit events
emitter.emit('player:join', 'player-123');

// Remove listeners
emitter.off('player:join', handler);

// One-time listeners
emitter.once('game:start', () => {
  console.log('Game started');
});
```

## API

### EventEmitter

- `on(event: string- `on(event: string- `on(event: string- `on(event: string- `on(event: string- `on(event: stal- `on(event: string- `from- `on(event: string- `on(event: string- `on(event: string- `on(event: string- `on(event: string- `on(event: back)` - Subscribe to an eve- `on(event: string- `on(event: string- `on(event: string- `on(events

####icense

MIT
