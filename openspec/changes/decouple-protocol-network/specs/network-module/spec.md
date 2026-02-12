## MODIFIED Requirements

### Requirement: NetworkModule public API
The NetworkModule SHALL only depend on `IProtocolCodec` interface for protocol operations. It SHALL NOT import or reference any concrete protocol classes (JsonProtocol, TextProtocol, ProtobufProtocol, ProtocolFactory, MessageProtocol).

The `NetworkModuleConfig` SHALL require:
- `eventBus` - IEventBus instance
- `codec` - IProtocolCodec instance (required)
- `timeout` (optional)
- `enableLogging` (optional)
- `reconnect` (optional)

#### Scenario: NetworkModule constructed with codec
- **WHEN** a NetworkModule is constructed with a valid `codec` implementing IProtocolCodec
- **THEN** it SHALL use the codec for message serialization and deserialization

#### Scenario: NetworkModule does not expose protocol concrete classes
- **WHEN** the `@rangechow/network` package is imported
- **THEN** it SHALL NOT export JsonProtocol, TextProtocol, ProtobufProtocol, ProtocolFactory, or MessageProtocol

## REMOVED Requirements

### Requirement: createNetworkModule factory function
**Reason**: Replaced by `createProtocolAwareNetwork` in `@rangechow/protocol`. NetworkModule no longer owns protocol creation.
**Migration**: Replace `import { createNetworkModule } from '@rangechow/network'` with `import { createProtocolAwareNetwork } from '@rangechow/protocol'`

### Requirement: NetworkModule.switchProtocol method
**Reason**: Protocol switching is no longer a NetworkModule responsibility. If needed, consumers should create a new NetworkModule with a different codec.
**Migration**: Create a new NetworkModule instance with the desired protocol codec instead of calling switchProtocol.

### Requirement: ConnectOptions protocol fields
**Reason**: Protocol selection is handled at NetworkModule creation time via createProtocolAwareNetwork, not at connect time.
**Migration**: Pass protocol type to `createProtocolAwareNetwork({ protocol: 'text' })` instead of `connect(url, { protocol: 'text' })`.
