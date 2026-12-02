import { chmod, lstat, mkdir, realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { orbitContextRuntime } from './orbit-architecture';

/** Uses the runtime's private host-configured Codex home, otherwise creates a separate Orbit home. */
export async function prepareOrbitCodexHome(): Promise<string> {
  const runtime = (process.env.ORBIT_CONTEXT_RUNTIME || orbitContextRuntime || 'default').replace(/[^a-zA-Z0-9._-]/g, '_');
  const userHome = process.env.HOME || homedir();
  const sharedHome = resolve(join(userHome, '.codex'));
  const configuredHome = process.env.CODEX_HOME ? resolve(process.env.CODEX_HOME) : null;
  const runtimeHome = configuredHome && configuredHome !== sharedHome ? configuredHome : null;
  const stateRoot = process.env.XDG_STATE_HOME || join(userHome, '.local', 'state');
  const orbitHome = resolve(process.env.ORBIT_CODEX_HOME || runtimeHome || join(stateRoot, 'orbit', 'codex', runtime));
  if (orbitHome === sharedHome) throw new Error('A sessão do Orbit não pode usar o CODEX_HOME global do usuário.');

  await mkdir(orbitHome, { recursive: true, mode: 0o700 });
  const home = await lstat(orbitHome);
  if (!home.isDirectory() || home.isSymbolicLink()) throw new Error('O diretório do Codex do Orbit deve ser um diretório privado real.');
  await chmod(orbitHome, 0o700);

  const authPath = join(orbitHome, 'auth.json');
  try {
    if ((await lstat(authPath)).isSymbolicLink()) {
      const target = await realpath(authPath);
      const sharedAuth = await realpath(join(sharedHome, 'auth.json'));
      if (target !== sharedAuth || !runtimeHome || orbitHome !== runtimeHome) {
        throw new Error('O link de autenticação do Codex só pode apontar para a sessão global a partir de um CODEX_HOME privado configurado.');
      }
    }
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
