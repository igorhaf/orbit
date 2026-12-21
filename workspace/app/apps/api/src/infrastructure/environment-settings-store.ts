import {randomUUID} from 'node:crypto';
import {chmod,readFile,rename,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {parse} from 'dotenv';
import type {EnvironmentSettingsStore} from '../ports/environment-settings';

const envFile = resolve(process.env.ORBIT_API_ENV_FILE || resolve(__dirname, '../../.env'));
const webEnvFile = resolve(process.env.ORBIT_WEB_ENV_FILE || resolve(__dirname, '../../../web/.env.local'));

function readStoredEnv(text: string) { return parse(text); }

function serializeValue(value: string) { return JSON.stringify(value); }

async function saveEnvironment(path: string, changes: Record<string,string>, clear: string[]) {
  let source = '';
  try { source = await readFile(path, 'utf8'); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  const lines = source.split(/\r?\n/);
  const updates = new Map(Object.entries(changes));
  for (const key of clear) updates.set(key, '');
  for (const [key, value] of updates) {
    const line = `${key}=${serializeValue(value)}`;
    const pattern = new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=`);
    const index = lines.findIndex(existing => pattern.test(existing));
    if (index === -1) lines.push(line); else lines[index] = line;
  }
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  const temp = `${path}.${randomUUID()}.tmp`;
  await writeFile(temp, `${lines.join('\n')}\n`, { mode: 0o600, flag: 'w' });
  await chmod(temp, 0o600);
  await rename(temp, path);
}

export class FileEnvironmentSettingsStore implements EnvironmentSettingsStore {
  async read(){
    let stored:Record<string,string>={};
    try { stored=readStoredEnv(await readFile(envFile,'utf8')); } catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
    try { stored.NEXT_PUBLIC_API_URL=readStoredEnv(await readFile(webEnvFile,'utf8')).NEXT_PUBLIC_API_URL||stored.NEXT_PUBLIC_API_URL; } catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
    return stored;
  }
  saveApi(changes:Record<string,string>,clear:string[]){return saveEnvironment(envFile,changes,clear);}
  saveWeb(changes:Record<string,string>,clear:string[]){return saveEnvironment(webEnvFile,changes,clear);}
  runtimeValue(key:string){return process.env[key];}
  applyRuntimeValue(key:string,value:string){process.env[key]=value;}
}
