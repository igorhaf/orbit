/** Data-only parsing. Each product decides precedence and presentation for OAuth outcomes. */
export function parseSocialLoginFragment<User extends { id: string; email: string }>(hash: string) {
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const token = params.get('token');
  const rawUser = params.get('user');
  let user: User | null = null;
  let tokenInvalid = false;
  if (token && rawUser) {
    try {
      const parsed = JSON.parse(rawUser) as User;
      if (!parsed?.id || !parsed?.email) throw new Error('invalid user');
      user = parsed;
    } catch { tokenInvalid = true; }
  }
  const email = params.get('email');
  return {
    hasError: params.has('error'),
    error: params.get('error'),
    mfaRequired: params.get('mfa_required') === 'true',
    challengeId: params.get('challenge_id'),
    email,
    emailHint: params.get('email_hint') || email,
    token,
    user,
    tokenInvalid,
  };
}

/** Shares the MFA request and response check without storing or exposing a session. */
export async function confirmSocialLoginMfa<User>(
  send: <T>(path: string, method: 'POST', body: Record<string, string>) => Promise<T>,
  email: string,
  challengeId: string,
  code: string,
): Promise<{ token: string; user: User }> {
  const result = await send<{ token?: string; user?: User }>('/auth/login', 'POST', {
    email, mfa_challenge_id: challengeId, mfa_code: code,
  });
  if (!result.token || !result.user) throw new Error('A confirmação não retornou uma sessão.');
  return { token: result.token, user: result.user };
}
