import { ConsoleProfile, RouteManagerProfile } from '../types';
import { ConsoleProfileService, RouteManagerService } from './database.service';

export type UserType = 'console' | 'route_manager' | 'business_panel';

export interface AuthSession {
  userType: UserType;
  userId: number;
  username: string;
  profile: ConsoleProfile | RouteManagerProfile | any;
}

const SESSION_KEY = 'auth_session';

export class AuthService {
  private static currentSession: AuthSession | null = null;

  static async loginConsole(username: string, password: string): Promise<AuthSession> {
    try {
      const profile = await ConsoleProfileService.getByUsername(username);

      if (!profile) {
        throw new Error('Invalid username or password');
      }

      if (profile.password !== password) {
        throw new Error('Invalid username or password');
      }

      const session: AuthSession = {
        userType: 'console',
        userId: profile.id,
        username: profile.username,
        profile,
      };

      this.saveSession(session);
      return session;
    } catch (error) {
      console.error('Console login failed:', error);
      throw error;
    }
  }

  static async loginRouteManager(username: string, password: string): Promise<AuthSession> {
    try {
      const profile = await RouteManagerService.getByUsername(username);

      if (!profile) {
        throw new Error('Invalid username or password');
      }

      if (profile.password !== password) {
        throw new Error('Invalid username or password');
      }

      const session: AuthSession = {
        userType: 'route_manager',
        userId: profile.id,
        username: profile.username,
        profile,
      };

      this.saveSession(session);
      return session;
    } catch (error) {
      console.error('Route manager login failed:', error);
      throw error;
    }
  }

  static async loginBusinessPanel(username: string, password: string): Promise<AuthSession> {
    try {
      const { data, error } = await (await import('../lib/supabase')).supabase
        .from('business_panel_users')
        .select('*')
        .eq('username', username)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        throw new Error('Invalid username or password');
      }

      if (data.password !== password) {
        throw new Error('Invalid username or password');
      }

      const session: AuthSession = {
        userType: 'business_panel',
        userId: data.id,
        username: data.username,
        profile: data,
      };

      this.saveSession(session);
      return session;
    } catch (error) {
      console.error('Business panel login failed:', error);
      throw error;
    }
  }

  private static saveSession(session: AuthSession): void {
    this.currentSession = session;
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    window.dispatchEvent(new CustomEvent('authStateChanged', { detail: session }));
  }

  static logout(): void {
    this.currentSession = null;
    localStorage.removeItem(SESSION_KEY);
    window.dispatchEvent(new CustomEvent('authStateChanged', { detail: null }));
  }

  static getSession(): AuthSession | null {
    if (this.currentSession) {
      return this.currentSession;
    }

    try {
      const stored = localStorage.getItem(SESSION_KEY);
      if (stored) {
        this.currentSession = JSON.parse(stored);
        return this.currentSession;
      }
    } catch (error) {
      console.error('Failed to parse session:', error);
    }

    return null;
  }

  static isAuthenticated(): boolean {
    return this.getSession() !== null;
  }

  static requireConsoleAuth(): ConsoleProfile {
    const session = this.getSession();
    if (!session || session.userType !== 'console') {
      throw new Error('Console authentication required');
    }
    return session.profile as ConsoleProfile;
  }

  static requireRouteManagerAuth(): RouteManagerProfile {
    const session = this.getSession();
    if (!session || session.userType !== 'route_manager') {
      throw new Error('Route manager authentication required');
    }
    return session.profile as RouteManagerProfile;
  }

  static requireBusinessPanelAuth(): any {
    const session = this.getSession();
    if (!session || session.userType !== 'business_panel') {
      throw new Error('Business panel authentication required');
    }
    return session.profile;
  }

  static async refreshProfile(): Promise<void> {
    const session = this.getSession();
    if (!session) return;

    try {
      if (session.userType === 'console') {
        const profile = await ConsoleProfileService.getById(session.userId);
        if (profile) {
          session.profile = profile;
          this.saveSession(session);
        }
      } else if (session.userType === 'route_manager') {
        const profile = await RouteManagerService.getById(session.userId);
        if (profile) {
          session.profile = profile;
          this.saveSession(session);
        }
      }
    } catch (error) {
      console.error('Failed to refresh profile:', error);
    }
  }
}
