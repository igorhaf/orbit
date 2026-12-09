import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(scryptCallback);
import type { Pool } from 'pg';
import { evaluatePermissions } from '../../../src/access/privileges.ts';
import { simulatedDemoContext } from '../../../src/access/profile-simulation-core.ts';

export type Principal = { actorId: string; root: boolean; permissions: string[]; simulation: ReturnType<typeof simulatedDemoContext> | null };

/** Sessions are opaque, random bearer tokens; only their SHA-256 digests are stored. */
export async function authenticate(db: Pool, authorization: string | undefined, roleId: string | undefined): Promise<Principal | null> {
  const match = /^Bearer ([A-Za-z0-9_-]{32,256})$/.exec(authorization ?? '');
  if (!match) return null;
  const digest = createHash('sha256').update(match[1]).digest('hex');
  const result = await db.query<{ actor_id: string; is_root: boolean; permissions: string[] }>(
    `SELECT u.id AS actor_id, u.is_root, COALESCE(array_agg(DISTINCT rp.permission) FILTER (WHERE rp.permission IS NOT NULL), '{}') AS permissions
     FROM host_sessions s JOIN host_users u ON u.id=s.user_id AND u.active
     LEFT JOIN host_user_roles ur ON ur.user_id=u.id LEFT JOIN host_role_permissions rp ON rp.role_id=ur.role_id
     WHERE s.token_hash=$1 AND s.expires_at > now() AND s.revoked_at IS NULL GROUP BY u.id`, [digest]);
  const user = result.rows[0];
  if (!user) return null;
  if (roleId !== undefined) {
    if (!user.is_root || !roleId) return null;
    const roles = await db.query<{ id: string; name: string; permissions: string[] }>(
      `SELECT r.id,r.name,COALESCE(array_agg(rp.permission) FILTER (WHERE rp.permission IS NOT NULL),'{}') AS permissions
       FROM host_roles r LEFT JOIN host_role_permissions rp ON rp.role_id=r.id WHERE r.id=$1 GROUP BY r.id`, [roleId]);
    const role = roles.rows[0];
    if (!role) return null;
    const permissions = evaluatePermissions(false, role.permissions, [], [], [], role.permissions);
    return { actorId: user.actor_id, root: true, permissions, simulation: simulatedDemoContext(role, permissions) };
  }
  return { actorId: user.actor_id, root: user.is_root, permissions: user.is_root ? ['*'] : user.permissions, simulation: null };
}
export function allowed(principal: Principal, permission: string, method: string): boolean {
  if (principal.simulation && !['GET', 'HEAD'].includes(method)) return false;
  return principal.permissions.includes('*') || principal.permissions.includes(permission);
}

/** Verify a provisioned scrypt credential and issue a short-lived opaque session. */
export async function login(db: Pool, email: string, password: string): Promise<string | null> {
  if (!email || email.length > 200 || !password || password.length > 1024) return null;
  const result = await db.query<{ id: string; password_salt: string; password_hash: string }>(
    'SELECT id, password_salt, password_hash FROM host_users WHERE email=$1 AND active', [email.trim().toLowerCase()]);
  const user = result.rows[0];
  const salt = user?.password_salt ?? '00000000000000000000000000000000';
  const expected = Buffer.from(user?.password_hash ?? '0'.repeat(128), 'hex');
  const actual = await scrypt(password, salt, 64) as Buffer;
  if (!user || expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  const token = randomBytes(32).toString('base64url');
  await db.query("INSERT INTO host_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now() + interval '8 hours')",
    [createHash('sha256').update(token).digest('hex'), user.id]);
  return token;
}

/** Provision only the first ROOT, explicitly, without promoting existing users. */
export async function bootstrapRoot(db: Pool, env: NodeJS.ProcessEnv): Promise<void> {
  const { ORBIT_ROOT_NAME: name, ORBIT_ROOT_EMAIL: rawEmail, ORBIT_ROOT_PASSWORD: password } = env;
  if (!name && !rawEmail && !password) return;
  if (!name?.trim() || !rawEmail?.trim() || !password || password.length > 1024 || rawEmail.length > 200) throw new Error('Incomplete ROOT bootstrap configuration');
  const email = rawEmail.trim().toLowerCase();
  const salt = randomBytes(16).toString('hex');
  const hash = (await scrypt(password, salt, 64) as Buffer).toString('hex');
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('orbit-core-host-root-bootstrap'))");
    const existing = await client.query('SELECT 1 FROM host_users WHERE is_root LIMIT 1');
    if (!existing.rowCount) {
      await client.query('INSERT INTO host_users(id,name,email,password_salt,password_hash,is_root) VALUES($1,$2,$3,$4,$5,true)', [randomUUID(), name.trim(), email, salt, hash]);
    }
    await client.query('COMMIT');
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}

export async function logout(db: Pool, authorization: string | undefined): Promise<void> {
  const token = /^Bearer ([A-Za-z0-9_-]{32,256})$/.exec(authorization ?? '')?.[1];
  if (token) await db.query('UPDATE host_sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL', [createHash('sha256').update(token).digest('hex')]);
}
