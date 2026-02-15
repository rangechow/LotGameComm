# game-protocol-codec Specification (Delta)

## MODIFIED Requirements

### Requirement: WsMsgCmd values use uint32 encoding

`WsMsgCmd` constant values SHALL use the `0xSSTPNNNN` uint32 encoding scheme instead of the previous sequential uint16 values. For lobby client-server messages, values SHALL start at `0x01100000`.

#### Scenario: WsMsgCmd values
- **WHEN** accessing `WsMsgCmd.CLICK_COORDINATE_REQ`
- **THEN** it SHALL be a number in the `0x011000xx` range (not the old `0x0200`)

#### Scenario: WsMsgCmd key naming unchanged
- **WHEN** accessing WsMsgCmd keys
- **THEN** they SHALL follow the `XXX_REQ` / `XXX_RESP` naming convention (unchanged from previous)
