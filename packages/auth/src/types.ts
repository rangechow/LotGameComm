// ─── 鉴权配置 ──────────────────────────────────────────────
export interface AuthConfig {
  type: 'token' | 'app-id' | 'custom';
  token?: string;
  appId?: string;
  secret?: string;
  customAuth?: () => Promise<AuthData>;
}

// ─── 鉴权数据 ──────────────────────────────────────────────
export interface AuthData {
  token?: string;
  headers?: Record<string, string>;
  queryParams?: Record<string, string>;
}

// ─── 鉴权状态 ──────────────────────────────────────────────
export type AuthState = 'none' | 'pending' | 'authenticated' | 'failed';

// ─── 鉴权提供者接口 ──────────────────────────────────────────
/**
 * 鉴权能力抽象接口
 * AuthManager 是其默认实现
 */
export interface IAuthProvider {
  authenticate(config?: AuthConfig): Promise<AuthData>;
  isAuthenticated(): boolean;
  getState(): AuthState;
  getAuthData(): AuthData | null;
  getConfig(): AuthConfig | null;
  setConfig(config: AuthConfig): void;
  reset(): void;
  destroy(): void;
}

// ─── 鉴权事件接口 ──────────────────────────────────────────
/**
 * 鉴权模块专属事件定义
 */
export interface AuthEvents {
  'authenticated': (authData: AuthData) => void;
  'auth-error': (error: Error) => void;
  'auth-start': () => void;
  'auth-reset': () => void;
}
