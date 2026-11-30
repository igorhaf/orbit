import { chmod, lstat, mkdir, realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { orbitContextRuntime } from './orbit-architecture';

/** Gives each Orbit runtime a private Codex state directory; never reuses the VS Code login. */
export async function prepareOrbitCodexHome(): Promise<string> {
  const runtime = (process.env.ORBIT_CONTEXT_RUNTIME || orbitContextRuntime || 'default').replace(/[^a-zA-Z0-9._-]/g, '_');
  const stateRoot = process.env.XDG_STATE_HOME || join(process.env.HOME || homedir(), '.local', 'state');
  const orbitHome = resolve(process.env.ORBIT_CODEX_HOME || join(stateRoot, 'orbit', 'codex', runtime));
  const sharedHome = resolve(process.env.CODEX_HOME || join(process.env.HOME || homedir(), '.codex'));
  if (orbitHome === sharedHome) throw new Error('ORBIT_CODEX_HOME precisa ser separado do CODEX_HOME global.');

  await mkdir(orbitHome, { recursive: true, mode: 0o700 });
  const home = await lstat(orbitHome);
  if (!home.isDirectory() || home.isSymbolicLink()) throw new Error('O diretório do Codex do Orbit deve ser um diretório privado real.');
  await chmod(orbitHome, 0o700);

  const authPath = join(orbitHome, 'auth.json');
  try {
    if ((await lstat(authPath)).isSymbolicLink()) throw new Error('A autenticação do Codex do Orbit não pode ser um link simbólico.');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  try {
    if (await realpath(orbitHome) === await realpath(sharedHome)) {
      throw new Error('A sessão do Codex do Orbit não pode compartilhar o diretório global.');
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  return orbitHome;
}
