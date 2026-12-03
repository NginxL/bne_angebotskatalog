import { request } from './request';

/** Public login settings, served by the backend (GET /api/auth/config). */
export interface AuthConfig {
  enabled: boolean;
  authorize_url: string | null;
  client_id: string | null;
  redirect_uri: string | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string | null;
}

/** The logged-in user; an agent also gets their agent row and its institution (one login = one agent). */
export interface Me {
  email: string | null;
  username: string | null;
  roles: string[];
  is_redaktion: boolean;
  agent_id: string | null;
  institution_id: string | null;
}

export const getAuthConfig = () => request<AuthConfig>('/auth/config');

export const exchangeCode = (code: string, codeVerifier: string) =>
  request<TokenResponse>('/auth/token', {
    method: 'POST',
    body: JSON.stringify({ code, code_verifier: codeVerifier }),
  });

export const getMe = (authToken: string) => request<Me>('/auth/me', undefined, authToken);
