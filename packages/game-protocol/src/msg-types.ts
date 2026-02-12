// 客户端 <-> 服务端 共享的 WS 消息类型 ID
export const WsMsgType = {
  CLICK_COORDINATE_REQ:  0x0001,
  CLICK_COORDINATE_RESP: 0x0002,
} as const;

export type WsMsgTypeValue = (typeof WsMsgType)[keyof typeof WsMsgType];
