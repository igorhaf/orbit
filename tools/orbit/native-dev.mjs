import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuntimeHostConfig } from './runtime-host-config.mjs';

function loadLocalEnvironment(appRoot) {
  for (const path of [
    resolve(appRoot, 'apps/api/.env'),
    resolve(appRoot, '.env'),
    resolve(appRoot, '../.env'),
  ]) {
    if (existsSync(path)) process.loadEnvFile(path);
  }
}

export function createNativeDevPlan(appRoot, sourceEnvironment = process.env) {
  const runtime = loadRuntimeHostConfig(appRoot, { theme: sourceEnvironment.THEME || 'dark' });
  const require = createRequire(resolve(appRoot, 'package.json'));
  const concurrentlyPackagePath = require.resolve('concurrently/package.json');
  const concurrentlyPackage = JSON.parse(readFileSync(concurrentlyPackagePath, 'utf8'));
  const concurrentlyBin = typeof concurrentlyPackage.bin === 'string'
    ? concurrentlyPackage.bin
    : concurrentlyPackage.bin?.concurrently;
  if (!concurrentlyBin) throw new Error('Executável concurrently não declarado pelo pacote local.');

  const environment = { ...sourceEnvironment, ...runtime.environment };
  if (['safdoulas', 'suinda', 'rumo', 'gastro-oceanica'].includes(runtime.id)) {
    environment.ORBIT_PRODUCT = runtime.id;
  }

  return {
    runtime,
    command: process.execPath,
    args: [
      resolve(dirname(concurrentlyPackagePath), concurrentlyBin),
      '-n', 'api,web', '-c', 'blue,green',
      'npm run dev -w apps/api',
      'npm run dev -w apps/web',
    ],
    cwd: appRoot,
    environment,
  };
}

export function startNativeDev(appRoot = process.cwd()) {
  loadLocalEnvironment(appRoot);
  const plan = createNativeDevPlan(appRoot);
  console.log(`Orbit ${plan.runtime.name} em desenvolvimento: Web ${plan.runtime.webPort}, API ${plan.runtime.apiPort}.`);
  const child = spawn(plan.command, plan.args, { cwd: plan.cwd, env: plan.environment, stdio: 'inherit' });
  child.on('error', error => {
    console.error(`Falha ao iniciar Orbit ${plan.runtime.name}: ${error.message}`);
    process.exitCode = 1;
  });
  child.on('exit', (code, signal) => {
    process.exitCode = code ?? (signal ? 1 : 0);
  });
  return child;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startNativeDev();
}
