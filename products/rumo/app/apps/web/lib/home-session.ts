import { api } from './api-client';
import { clearSession, getToken, getUser, setUser } from './session';
import type { User } from './api-contract';

type HomeSessionOptions = {
  setCurrentUser: (user: User | null) => void;
  setSessionResolved: (resolved: boolean) => void;
  onAuthenticated?: () => void;
  onDataChange?: () => void;
  onRecoverableError?: (message: string) => void;
};

/** Mounts the shared home authentication lifecycle; callers retain their product data loaders. */
export function mountHomeSession(options: HomeSessionOptions): () => void {
  let active = true;
  const cached = getUser(), token = getToken();
  if (token) {
    api<User>('/auth/me')
      .then(account => {
        if (!active) return;
        options.setCurrentUser(account);
        setUser(account);
        options.onAuthenticated?.();
      })
      .catch(error => {
        if (!active) return;
        const status = (error as Error & { status?: number }).status;
        if (status === 401 || status === 403) {
          clearSession();
          options.setCurrentUser(null);
        } else if (cached) {
          options.setCurrentUser(cached);
          options.onRecoverableError?.((error as Error).message);
        }
      })
      .finally(() => { if (active) options.setSessionResolved(true); });
  } else {
    queueMicrotask(() => { if (active) options.setSessionResolved(true); });
  }
  const onAccount = () => { if (!getToken()) options.setCurrentUser(null); };
  if (options.onDataChange) window.addEventListener('data:changed', options.onDataChange);
  window.addEventListener('account:changed', onAccount);
  return () => {
    active = false;
    if (options.onDataChange) window.removeEventListener('data:changed', options.onDataChange);
    window.removeEventListener('account:changed', onAccount);
  };
}
