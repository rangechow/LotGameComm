# protocol-registry Specification (Delta)

## MODIFIED Requirements

### Requirement: autoMsgCmdStart derives from WsMsgCmd

`initializeProtocolRegistry` SHALL default `autoMsgCmdStart` to `max(WsMsgCmd values) + 1` instead of the previous hardcoded `0x0100`.

#### Scenario: Default autoMsgCmdStart
- **WHEN** `initializeProtocolRegistry({ protoDefinition: ... })` is called without `autoMsgCmdStart`
- **THEN** unbound messages SHALL be assigned msgCmd values starting from `max(WsMsgCmd values) + 1`

#### Scenario: Explicit autoMsgCmdStart
- **WHEN** `initializeProtocolRegistry({ autoMsgCmdStart: 0x02000000, protoDefinition: ... })` is called
- **THEN** unbound messages SHALL be assigned msgCmd values starting from `0x02000000`

## ADDED Requirements

### Requirement: msgCmdToMessageName import

`protocol-registry.ts` SHALL import `msgCmdToMessageName` from `msg-cmd-map.ts` for use as an auxiliary lookup source.
