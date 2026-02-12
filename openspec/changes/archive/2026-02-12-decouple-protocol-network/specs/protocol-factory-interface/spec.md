## ADDED Requirements

### Requirement: IProtocolFactory interface definition
The protocol package SHALL export an `IProtocolFactory` interface that defines the abstract contract for creating protocol codec instances.

The interface SHALL include:
- `createProtocol(type, options, eventBus?)` - creates an IProtocolCodec instance
- `getDefaultProtocol()` - returns the current default ProtocolType
- `setDefaultProtocol(type)` - sets the default ProtocolType
- `getAvailableProtocols()` - returns available ProtocolType list

#### Scenario: ProtocolFactory implements IProtocolFactory
- **WHEN** the existing ProtocolFactory class is used
- **THEN** it SHALL satisfy the IProtocolFactory interface contract

#### Scenario: Custom factory implementation
- **WHEN** a consumer implements IProtocolFactory with a custom class
- **THEN** it SHALL be accepted anywhere IProtocolFactory is expected
