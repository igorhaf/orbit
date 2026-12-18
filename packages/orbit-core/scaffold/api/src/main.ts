import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import { authenticate, allowed, login, logout, bootstrapRoot } from './access.ts';
import { PluginRegistry } from './plugin-registry.ts';
import { verifyInventoryRequest } from '../../../src/access/environment-inventory-auth.ts';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must identify the isolated product database');
const db = new Pool({ connectionString: process.env.DATABASE_URL });
const root = resolve(process.cwd(), '../..');
const version = JSON.parse(readFileSync(resolve(process.cwd(), 'core-host-version.json'), 'utf8'));
const plugins = new PluginRegistry(root, version.coreApiVersion, version.coreVersion);
const server = createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  const send = (status: number, body: unknown) => { res.writeHead(status); res.end(JSON.stringify(body)); };
  try {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (path === '/health' && req.method === 'GET') return send(200, { ok: true });
    // The signed inventory is a service identity restricted to this read-only route.
    // User sessions retain the array response consumed by the standalone UI.
    if (Object.keys(req.headers).some(name => name.startsWith('x-orbit-inventory-'))) {
      if (typeof version.runtimeId !== 'string' || req.headers['x-orbit-simulated-role'] !== undefined || !verifyInventoryRequest({
        method: req.method ?? '', path, remoteAddress: req.socket.remoteAddress, headers: req.headers,
        runtime: version.runtimeId, secret: process.env.ORBIT_RUNTIME_INVENTORY_SECRET,
      })) return send(401, { error: 'Unauthorized inventory' });
      return send(200, {
        runtime: { id: version.runtimeId, core: version.coreApiVersion, sourcePackageVersion: version.coreVersion, host: 'metadata' },
        plugins: plugins.catalog(),
      });
    }
    if (path === '/auth/login' && req.method === 'POST') {
      let body = '';
      for await (const chunk of req) { body += chunk; if (body.length > 4096) return send(413, { error: 'Too large' }); }
      let input: unknown;
      try { input = JSON.parse(body); } catch { return send(400, { error: 'Invalid request' }); }
      if (!input || typeof input !== 'object' || typeof (input as Record<string, unknown>).email !== 'string' || typeof (input as Record<string, unknown>).password !== 'string') return send(400, { error: 'Invalid request' });
      const fields = input as { email: string; password: string };
      const token = await login(db, fields.email, fields.password);
      return token ? send(200, { token }) : send(401, { error: 'Unauthorized' });
    }
    const roleHeader = req.headers['x-orbit-simulated-role'];
    if (Array.isArray(roleHeader)) return send(400, { error: 'Invalid simulation role' });
    const principal = await authenticate(db, req.headers.authorization, roleHeader);
    if (!principal) return send(401, { error: 'Unauthorized' });
    if (path === '/auth/logout' && req.method === 'POST' && !principal.simulation) { await logout(db, req.headers.authorization); return send(200, { ok: true }); }
    if (req.method !== 'GET') return send(403, { error: 'Forbidden' });
    if (path === '/auth/me') return send(200, principal);
    if (path === '/access/roles' && principal.root && !principal.simulation) {
      const roles = await db.query('SELECT id, name FROM host_roles ORDER BY name, id');
      return send(200, roles.rows);
    }
    if (path === '/plugins' && !principal.simulation && allowed(principal, 'plugins.read', req.method)) return send(200, plugins.list());
    return send(404, { error: 'Not found' });
  } catch { return send(500, { error: 'Internal error' }); }
});
bootstrapRoot(db, process.env).then(() => server.listen(Number(process.env.PORT ?? 3001), process.env.HOST ?? '127.0.0.1')).catch(() => { console.error('ROOT bootstrap failed'); process.exitCode = 1; void db.end(); });
