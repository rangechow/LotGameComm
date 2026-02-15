/**
 * Service ID constants for uint32 command encoding.
 *
 * Command layout (uint32):
 *   Bits 31-24: Service ID (SS)
 *   Bits 23-20: Protocol Type (T)
 *   Bits 19-16: Reserved (P)
 *   Bits 15-0:  Sequence Number (NNNN)
 *
 * Example: 0x01100002
 *   SS=0x01 (LOBBY), T=0x1 (client-server), P=0x0, NNNN=0x0002
 */

export const ServiceId = {
  /** System / internal messages (SS=0x00) */
  SYSTEM: 0x00,
  /** Lobby service (SS=0x01) */
  LOBBY: 0x01,
  /** Room service (SS=0x02) */
  ROOM: 0x02,
} as const;

export type ServiceIdValue = (typeof ServiceId)[keyof typeof ServiceId];

export const ProtocolType = {
  /** System-internal protocol (T=0x0) */
  INTERNAL: 0x0,
  /** Client-server protocol (T=0x1) */
  CLIENT_SERVER: 0x1,
} as const;

export type ProtocolTypeValue = (typeof ProtocolType)[keyof typeof ProtocolType];
