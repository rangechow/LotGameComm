// Network message types

export enum MessageType {
  // Auth messages
  AUTH_REQUEST = 'AUTH_REQUEST',
  AUTH_RESPONSE = 'AUTH_RESPONSE',
  AUTH_SUCCESS = 'AUTH_SUCCESS',
  AUTH_FAILURE = 'AUTH_FAILURE',
  
  // Game messages
  GAME_STATE = 'GAME_STATE',
  PLAYER_ACTION = 'PLAYER_ACTION',
  GAME_EVENT = 'GAME_EVENT',
  
  // System messages
  PING = 'PING',
  PONG = 'PONG',
  ERROR = 'ERROR',
}

export interface BaseMessage {
  type: MessageType;
  timestamp: number;
}

export interface ClientMessage extends BaseMessage {
  type: MessageType.AUTH_REQUEST | MessageType.PLAYER_ACTION | MessageType.PING;
  data?: any;
}

export interface ServerMessage extends BaseMessage {
  type: MessageType.AUTH_RESPONSE | MessageType.GAME_STATE | MessageType.GAME_EVENT | MessageType.PONG | MessageType.ERROR;
  data?: any;
  error?: string;
}
