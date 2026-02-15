/**
 * Bit manipulation utilities for uint32 command encoding.
 *
 * Layout: 0xSSTPNNNN
 *   SS   = Service ID     (bits 31-24, 8 bits)
 *   T    = Protocol Type  (bits 23-20, 4 bits)
 *   P    = Reserved       (bits 19-16, 4 bits)
 *   NNNN = Sequence Number (bits 15-0, 16 bits)
 */

/** Extract the Service ID (SS) from a uint32 command. */
export function extractServiceId(cmd: number): number {
  return (cmd >>> 24) & 0xFF;
}

/** Extract the Protocol Type (T) from a uint32 command. */
export function extractProtocolType(cmd: number): number {
  return (cmd >>> 20) & 0x0F;
}

/** Extract the sequence number (NNNN) from a uint32 command. */
export function extractSequence(cmd: number): number {
  return cmd & 0xFFFF;
}

/** Check if a command is a client-server protocol message (T=1). */
export function isClientServer(cmd: number): boolean {
  return extractProtocolType(cmd) === 1;
}

/**
 * Build the base value for a given serviceId and protocolType.
 * The sequence number portion is set to 0.
 *
 * Example: buildCmdBase(0x01, 0x1) => 0x01100000
 */
export function buildCmdBase(serviceId: number, protocolType: number): number {
  return ((serviceId & 0xFF) << 24) | ((protocolType & 0x0F) << 20);
}

/**
 * Format a uint32 command as a zero-padded hex string.
 *
 * Example: formatCmd(0x01100002) => '0x01100002'
 */
export function formatCmd(cmd: number): string {
  return '0x' + (cmd >>> 0).toString(16).padStart(8, '0');
}
