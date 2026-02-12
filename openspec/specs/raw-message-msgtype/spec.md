## REMOVED Requirements

### Requirement: raw-message event SHALL include msgType as first parameter
**Reason**: Superseded by `unify-protocol-stack`. The `raw-message` event is now a fallback-only mechanism emitted when the codec fails to decode. The signature changed to `(data: string | ArrayBuffer)`. The `msgType` extraction was removed because the network module no longer performs frame header parsing — all decoding is delegated to the codec layer.
**Migration**: Use `on('message', (msg: ProtocolMessage) => ...)` for decoded messages. The `raw-message` event only fires when `codec.receiveAndDeserialize()` returns `null`.

### Requirement: Network module SHALL NOT depend on game-protocol package
**Status**: Still valid. `@rangechow/network` does not depend on `@rangechow/game-protocol`. See `network-module/spec.md`.

### Requirement: All raw-message consumers SHALL use updated signature
**Reason**: Superseded. `ClickNetworkSender` no longer uses `raw-message` — it uses the standard `message` event with decoded `ProtocolMessage` objects.
**Migration**: See `network-module/spec.md` for current `raw-message` behavior.
