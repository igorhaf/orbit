import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const profile = JSON.parse(readFileSync(new URL('./product.profile.json', import.meta.url), 'utf8'));
const codeDevelopmentPlugins = ['codex-ide', 'software-development'];
if (profile.aiPolicy !== 'assistive-only' || profile.aiCodeDevelopment !== false) throw new Error('Perfil inválido: produtos gerados permitem somente IA assistiva.');
if (!Array.isArray(profile.plugins?.enabled) || !Array.isArray(profile.plugins?.disabled) || profile.plugins.enabled.some(id => codeDevelopmentPlugins.includes(id))) throw new Error('Perfil inválido: plugins de desenvolvimento de código não podem ser habilitados neste produto.');
const enabled = [...new Set(profile.plugins.enabled)];
const disabled = [...new Set([...profile.plugins.disabled, ...codeDevelopmentPlugins])].filter(id => !enabled.includes(id));
if (!process.argv.includes('--write')) { console.log(JSON.stringify({database:profile.database.name, enabled, disabled}, null, 2)); process.exit(0); }
if (!process.env.DATABASE_URL || decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.slice(1)) !== profile.database.name) throw new Error('DATABASE_URL precisa apontar para o banco isolado declarado no perfil.');
const require = createRequire(new URL('./app/package.json', import.meta.url));
const { Client } = require('pg');
const client = new Client({connectionString:process.env.DATABASE_URL});
await client.connect();
try {
  await client.query('BEGIN');
  for (const [isEnabled, ids] of [[true, enabled], [false, disabled]]) for (const id of ids) await client.query('INSERT INTO plugin_settings(plugin_id,enabled) VALUES($1,$2) ON CONFLICT(plugin_id) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=now()', [id, isEnabled]);
  await client.query('COMMIT'); console.log('Perfil aplicado. Inicie a aplicação após configurar o banco.');
} catch (error) { await client.query('ROLLBACK'); throw error; } finally { await client.end(); }
