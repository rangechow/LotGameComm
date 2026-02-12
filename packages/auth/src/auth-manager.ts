import { AuthConfig, AuthData, AuthState, AuthEvents, IAuthProvider } from './types';
import { IEventBus } from '@rangechow/game-events';

/**
 * 鉴权管理器
 * 负责处理连接鉴权流程、鉴权状态管理和鉴权信息缓存
 */
export class AuthManager implements IAuthProvider {
  private state: AuthState = 'none';
  private authConfig: AuthConfig | null = null;
  private authData: AuthData | null = null;
  private eventBus?: IEventBus<AuthEvents>;

  constructor(eventBus?: IEventBus<AuthEvents>) {
    this.eventBus = eventBus;
  }

  /**
   * 设置鉴权配置
   */
  setConfig(config: AuthConfig): void {
    this.authConfig = config;
  }

  /**
   * 获取当前鉴权状态
   */
  getState(): AuthState {
    return this.state;
  }

  /**
   * 是否已鉴权
   */
  isAuthenticated(): boolean {
    return this.state === 'authenticated';
  }

  /**
   * 获取鉴权数据
   */
  getAuthData(): AuthData | null {
    return this.authData;
  }

  /**
   * 获取鉴权配置
   */
  getConfig(): AuthConfig | null {
    return this.authConfig;
  }

  /**
   * 执行鉴权
   */
  async authenticate(config?: AuthConfig): Promise<AuthData> {
    const authConfig = config || this.authConfig;
    if (!authConfig) {
      throw new Error('鉴权配置未设置');
    }

    this.authConfig = authConfig;
    this.state = 'pending';
    this.eventBus?.emit('auth-start');

    try {
      let data: AuthData;

      switch (authConfig.type) {
        case 'token':
          data = this.authenticateWithToken(authConfig);
          break;
        case 'app-id':
          data = this.authenticateWithAppId(authConfig);
          break;
        case 'custom':
          data = await this.authenticateWithCustom(authConfig);
          break;
        default:
          throw new Error(`不支持的鉴权类型: ${(authConfig as any).type}`);
      }

      this.authData = data;
      this.state = 'authenticated';
      this.eventBus?.emit('authenticated', data);
      return data;
    } catch (error) {
      this.state = 'failed';
      this.authData = null;
      const err = error instanceof Error ? error : new Error(String(error));
      this.eventBus?.emit('auth-error', err);
      throw err;
    }
  }

  /**
   * 重置鉴权状态（断线后调用）
   */
  reset(): void {
    this.state = 'none';
    this.authData = null;
    this.eventBus?.emit('auth-reset');
  }

  /**
   * 构建带鉴权信息的 WebSocket URL
   */
  buildAuthUrl(baseUrl: string): string {
    if (!this.authData?.queryParams) return baseUrl;

    const separator = baseUrl.includes('?') ? '&' : '?';
    const params = Object.entries(this.authData.queryParams)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
      .join('&');
    return `${baseUrl}${separator}${params}`;
  }

  // ─── 便捷事件方法（供测试使用） ──────────────────────────

  /**
   * 订阅事件（委托给 eventBus）
   */
  on<K extends keyof AuthEvents>(event: K, callback: AuthEvents[K]): void {
    this.eventBus?.on(event, callback as any);
  }

  // ─── 内部鉴权方法 ──────────────────────────────────────────

  private authenticateWithToken(config: AuthConfig): AuthData {
    if (!config.token) {
      throw new Error('Token 鉴权需要提供 token');
    }
    return {
      token: config.token,
      headers: { Authorization: `Bearer ${config.token}` },
      queryParams: { token: config.token },
    };
  }

  private authenticateWithAppId(config: AuthConfig): AuthData {
    if (!config.appId || !config.secret) {
      throw new Error('AppID/Secret 鉴权需要提供 appId 和 secret');
    }
    // 生成签名（简化版，实际应用应使用 HMAC 等）
    const timestamp = Date.now().toString();
    const signature = `${config.appId}:${config.secret}:${timestamp}`;
    return {
      headers: {
        'X-App-Id': config.appId,
        'X-Signature': signature,
        'X-Timestamp': timestamp,
      },
      queryParams: {
        appId: config.appId,
        signature,
        timestamp,
      },
    };
  }

  private async authenticateWithCustom(config: AuthConfig): Promise<AuthData> {
    if (!config.customAuth) {
      throw new Error('自定义鉴权需要提供 customAuth 函数');
    }
    return config.customAuth();
  }

  /**
   * 销毁鉴权管理器
   */
  destroy(): void {
    this.reset();
    this.authConfig = null;
    this.eventBus = undefined;
  }
}
