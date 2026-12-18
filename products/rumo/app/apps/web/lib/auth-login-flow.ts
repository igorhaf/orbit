export type LoginUser = { id: string; email: string };
export type SocialProvider = { id: string; name: string };
export type LoginResponse<User extends LoginUser> = {
  user?: User;
  token?: string;
  mfa_required?: boolean;
  challenge_id?: string;
  email_hint?: string;
};

type Send = <T>(path: string, method: 'POST', body: Record<string, string>) => Promise<T>;
type Get = <T>(path: string) => Promise<T>;

export async function loadSocialProviders(api: Get): Promise<SocialProvider[]> {
  const response = await api<{ providers: SocialProvider[] }>('/auth/social/providers');
  return response.providers;
}

export async function submitLogin<User extends LoginUser>(
  send: Send, email: string, password: string, challengeId?: string | null, code?: string,
): Promise<LoginResponse<User>> {
  return send<LoginResponse<User>>('/auth/login', 'POST', challengeId
    ? { email, mfa_challenge_id: challengeId, mfa_code: code || '' }
    : { email, password });
}

export function resolveLoginResponse<User extends LoginUser>(response: LoginResponse<User>, email: string, invalidSessionMessage: string):
  | { kind: 'mfa'; challengeId: string; hint: string }
  | { kind: 'session'; token: string; user: User } {
  if (response.mfa_required && response.challenge_id) return {
    kind: 'mfa', challengeId: response.challenge_id, hint: response.email_hint || email,
  };
  if (!response.user || !response.token) throw new Error(invalidSessionMessage);
  return { kind: 'session', token: response.token, user: response.user };
}

export async function startSocialLogin(send: Send, provider: string): Promise<string> {
  const response = await send<{ url: string }>('/auth/social/' + encodeURIComponent(provider) + '/start', 'POST', {});
  return response.url;
}
