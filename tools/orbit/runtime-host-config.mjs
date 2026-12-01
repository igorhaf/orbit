import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';

export function loadRuntimeHostConfig(appRoot, { theme = 'dark' } = {}) {
  const absoluteAppRoot = resolve(appRoot);
  let workspaceRoot = dirname(absoluteAppRoot);
  let manifest;
  while (workspaceRoot !== dirname(workspaceRoot)) {
    const manifestPath = resolve(workspaceRoot, 'orbit.workspace.json');
    if (existsSync(manifestPath)) {
      const candidate = JSON.parse(readFileSync(manifestPath, 'utf8'));
      const appPath = relative(workspaceRoot, absoluteAppRoot).split(sep).join('/');
      if (candidate.runtimes?.some(item => item.app === appPath)) {
        manifest = candidate;
        break;
      }
    }
    workspaceRoot = dirname(workspaceRoot);
  }
  if (!manifest) throw new Error(`orbit.workspace.json ausente para ${absoluteAppRoot}`);
  const appPath = relative(workspaceRoot, absoluteAppRoot).split(sep).join('/');
  const runtime = manifest.runtimes?.find(item => item.app === appPath);

  if (!runtime) throw new Error(`Runtime ausente em orbit.workspace.json para ${appPath}`);
  if (!Number.isInteger(runtime.webPort) || !Number.isInteger(runtime.apiPort)) {
    throw new Error(`Portas inválidas em orbit.workspace.json para ${runtime.id}`);
  }

  const localHost = ({ dev: 'forge', prod: 'workspace' })[runtime.id] || runtime.id;
  const environment = {
    API_HOST: '127.0.0.1',
    API_PORT: String(runtime.apiPort),
    WEB_HOSTNAME: '127.0.0.1',
    WEB_ORIGIN: `http://localhost:${runtime.webPort}`,
    WEB_LOCAL_ORIGIN: `http://${localHost}.local`,
    ORBIT_API_PROXY_URL: `http://127.0.0.1:${runtime.apiPort}`,
    ORBIT_ENV: 'development',
    PORT: String(runtime.webPort),
  };
  if (theme !== undefined) environment.THEME = theme;

  return { id: runtime.id, name: runtime.name || runtime.id, webPort: runtime.webPort, apiPort: runtime.apiPort, environment };
}
