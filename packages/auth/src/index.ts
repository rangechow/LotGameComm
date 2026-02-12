/**
 * @rangechow/auth
 * 游戏鉴权模块
 * 提供 Token、AppID、自定义等鉴权方式
 */

// 导出核心类
export { AuthManager } from './auth-manager';

// 导出类型定义
export type {
  AuthConfig,
  AuthData,
  AuthState,
  AuthEvents,
  IAuthProvider,
} from './types';
