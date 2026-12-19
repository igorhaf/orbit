import { api, send } from './api-client';
import type { User } from './api-contract';

export type AccessRole = { id: string; name: string; permissions: string[] };
export type AccessAccount = { id: string; name: string; email: string; is_root: boolean; disabled: boolean; roles: string[] };
export type AccessAudit = { id: number; actor_name: string; action: string; target: string; scope_type: string | null; scope_id: string | null; created_at: string };

export const readAccessIdentity = () => api<User>('/auth/me');
export async function readAccessData() {
  const [users, roles, permissions, audit] = await Promise.all([
    api<AccessAccount[]>('/access/users'),
    api<AccessRole[]>('/access/roles'),
    api<string[]>('/access/permissions'),
    api<AccessAudit[]>('/access/audit'),
  ]);
  return { users, roles, permissions, audit };
}
export async function readAccessSnapshot() {
  const [user, data] = await Promise.all([readAccessIdentity(), readAccessData()]);
  return { user, ...data };
}
export function readAccessAudit(scopeType: string, scopeId: string) {
  const query = scopeType && scopeId ? `?scope_type=${encodeURIComponent(scopeType)}&scope_id=${encodeURIComponent(scopeId)}` : '';
  return api<AccessAudit[]>(`/access/audit${query}`);
}

export const inviteAccessUser = (name: string, email: string, roles: string[]) => send('/access/invitations', 'POST', { name, email, roles });
export const renameAccessUser = (id: string, name: string) => send(`/access/users/${id}`, 'PATCH', { name });
export const requestAccessEmailChange = (id: string, email: string) => send(`/access/users/${id}/email-change`, 'POST', { email });
export const assignAccessRoles = (id: string, roles: string[]) => send(`/access/users/${id}`, 'PATCH', { roles });
export const setAccessUserDisabled = (id: string, disabled: boolean) => send(`/access/users/${id}`, 'PATCH', { disabled });
export const resetAccessPassword = (id: string, password: string) => send(`/access/users/${id}`, 'PATCH', { password });
export const saveAccessRole = (role: AccessRole) => send(`/access/roles/${role.id}`, 'POST', { name: role.name, permissions: role.permissions });
