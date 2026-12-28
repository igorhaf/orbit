import { coreBoundaryErrors } from './core-boundary.mjs';
import { validationActorArguments, validationObservation, observeArchitecture } from './architecture-observation.mjs';
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { buildCatalog } from './catalog.mjs';
import { validateScaffoldManifest, refreshScaffoldManifest, writeScaffoldManifest, coreApprovalSnapshot, clearCoreApproval, writeCoreApproval } from './core-scaffold.mjs';

const forbiddenTestSegments = new Set(['plugins']);
const forbiddenTestMarkers = ['.postgres.', '.integration.', '.browser.'];

function packageFor(config) {
  const matches = config.sharedPackages.filter(pkg => pkg.id === '@orbit/core-source');
  if (matches.length !== 1) throw new Error('A validação Core exige exatamente uma fonte canônica @orbit/core-source.');
  return matches[0];
}

function runtimeFor(root, config, id) {
  const matches = config.runtimes.filter(runtime => runtime.id === id);
  if (matches.length > 1) throw new Error(`Runtime de integração duplicado: ${id}.`);
  if (matches.length === 1) return matches[0];
  const profilePath = resolve(root, `products/${id}/product.profile.json`);
  if (!existsSync(profilePath) || lstatSync(profilePath).isSymbolicLink()) throw new Error(`Runtime de integração ausente ou duplicado: ${id}.`);
  const profile = JSON.parse(readFileSync(profilePath, 'utf8'));
  if (profile.id !== id || profile.app !== `products/${id}/app`) throw new Error(`Perfil de runtime inválido: ${id}.`);
  return { id, app: profile.app, webPort: profile.ports?.web, apiPort: profile.ports?.api };
}

function productValidationTargets(root, environment) {
  const directory = resolve(root, 'products');
  if (!existsSync(directory) || lstatSync(directory).isSymbolicLink()) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    if (!entry.isDirectory() || entry.isSymbolicLink()) return [];
    const profilePath = resolve(directory, entry.name, 'product.profile.json');
    try {
      const stat = lstatSync(profilePath);
      if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 2_000_000) return [];
      const profile = JSON.parse(readFileSync(profilePath, 'utf8'));
      return profile.id === entry.name && profile.app === `products/${entry.name}/app` && profile.coreValidationEnvironment === environment.id ? [entry.name] : [];
    } catch { return []; }
  });
}

function validateEnvironment(root, config) {
  if (config.runtimes.some(runtime => runtime.id === 'core')) throw new Error('Core deve permanecer em validationEnvironments, fora da lista de produtos/runtimes.');
  const environments = config.validationEnvironments || [];
  const matches = environments.filter(environment => environment.id === 'core');
  if (matches.length !== 1) throw new Error('Declare exatamente um ambiente de validação com id "core" em orbit.workspace.json.');
  const environment = matches[0];
  if (environment.kind !== 'isolated-core-validation' || environment.sourcePackage !== '@orbit/core-source') {
    throw new Error('O ambiente core deve validar isoladamente a fonte canônica @orbit/core-source.');
  }
  if (environment.integrationRuntime !== 'dev') throw new Error('O ambiente core deve usar Forge (runtime dev) como origem da primeira etapa.');
  const targets = [...new Set([...(environment.targets || []), ...productValidationTargets(root, environment)])];
  for (const target of targets) {
    const runtime = runtimeFor(root, config, target);
    const profilePath = resolve(root, `products/${target}/product.profile.json`);
    if (!existsSync(profilePath)) throw new Error(`Runtime gerado ${target} não tem product.profile.json para provar a faixa Core como validação.`);
    const profile = JSON.parse(readFileSync(profilePath, 'utf8'));
    if (profile.id !== target || profile.app !== runtime.app || profile.coreValidationEnvironment !== 'core') {
      throw new Error(`O perfil de ${target} não declara Core como sua faixa de validação.`);
    }
    if (profile.aiPolicy !== 'assistive-only' || profile.aiCodeDevelopment !== false
      || (profile.plugins?.enabled || []).some(id => ['ai', 'codex-ide', 'software-development'].includes(id))) {
      throw new Error(`O perfil de ${target} deve manter a IA desativada e não pode expor plugins de execução de IA.`);
    }
  }
  return { environment: { ...environment, targets }, integrationRuntime: runtimeFor(root, config, environment.integrationRuntime), corePackage: packageFor(config) };
}

function coreSpecs(root, corePackage, runtime, catalog) {
  const sourceByTarget = new Map(corePackage.files.map(file => [file.target, file.source]));
  const pluginDirectories = new Set();
  for (const plugin of catalog.runtimes[0]?.plugins.filter(item => item.registered) || []) {
    const runtimeRelative = plugin.path.startsWith(`${runtime.app}/`) ? plugin.path.slice(runtime.app.length + 1) : null;
    const source = runtimeRelative && sourceByTarget.get(runtimeRelative);
    if (source) pluginDirectories.add(source.slice(0, source.lastIndexOf('/')));
  }
  const specs = corePackage.files
    .filter(file => /^src\/.*\.spec\.ts$/.test(file.source))
    .filter(file => !file.source.split('/').some(segment => forbiddenTestSegments.has(segment)))
    .filter(file => ![...pluginDirectories].some(directory => file.source === directory || file.source.startsWith(`${directory}/`)))
    .filter(file => !forbiddenTestMarkers.some(marker => file.source.includes(marker)))
    .map(file => file.target)
    .filter(target => existsSync(resolve(root, runtime.app, target)))
    .sort();
  if (!specs.length) throw new Error('Nenhum teste unitário do Core, sem plugins de domínio, foi encontrado na projeção Forge.');
  return specs;
}

function command(id, cwd, args, reason) {
  return { id, cwd, executable: process.execPath, args, reason };
}

export function buildCoreValidationPlan(root, config) {
  const { environment, integrationRuntime, corePackage } = validateEnvironment(root, config);
  const packagePath = resolve(root, corePackage.path, 'package.json');
  const sourceVersionPath = resolve(root, corePackage.path, 'core-version.json');
  const projectedVersionPath = resolve(root, integrationRuntime.app, 'apps/api/core-version.json');
  for (const path of [packagePath, sourceVersionPath, projectedVersionPath]) if (!existsSync(path)) throw new Error(`Arquivo necessário para a validação Core ausente: ${path}`);
  const metadata = JSON.parse(readFileSync(packagePath, 'utf8'));
  const sourceApi = JSON.parse(readFileSync(sourceVersionPath, 'utf8'));
  const forgeApi = JSON.parse(readFileSync(projectedVersionPath, 'utf8'));
  const versionErrors = [];
  if (metadata.name !== corePackage.id || metadata.version !== corePackage.version) versionErrors.push('package.json e orbit.workspace.json divergem na versão da fonte Core.');
  if (JSON.stringify(sourceApi) !== JSON.stringify(forgeApi)) versionErrors.push('A versão de API projetada no Forge não corresponde à versão canônica mais recente.');
  let scaffold;
  try {
    const ui = config.sharedPackages.filter(pkg => pkg.id === '@orbit/ui-source');
    if (ui.length !== 1) throw new Error('Fonte canônica UI ausente ou duplicada.');
    const uiMetadata = JSON.parse(readFileSync(resolve(root, ui[0].path, 'package.json'), 'utf8'));
    if (uiMetadata.name !== ui[0].id || uiMetadata.version !== ui[0].version) throw new Error('Versão da fonte UI divergente.');
    const directory = resolve(root, corePackage.path, 'scaffold');
    const manifest = JSON.parse(readFileSync(resolve(directory, 'product-manifest.json'), 'utf8'));
    if (!manifest.sourceFiles) throw new Error('Inventário dos módulos Core ausente.');
    // A deployed scaffold must match the UI installed with that Core release.
    // DEV and composed candidates use the current canonical package above.
    let uiVersion = uiMetadata.version;
    const prior = corePackage.previousRelease;
    if (prior?.ui && corePackage.version === prior.version && corePackage.path === 'products/core') {
      for (const app of ['products/forge', 'products/workspace']) {
        const lock = JSON.parse(readFileSync(resolve(root, app, 'orbit.shared-lock.json'), 'utf8'));
        const installed = lock.packages.filter(pkg => pkg.id === ui[0].id);
        if (installed.length !== 1 || installed[0].version !== prior.ui.version || installed[0].integrity !== prior.ui.integrity)
          throw new Error('A versão instalada da UI diverge da versão vinculada ao Core estável.');
      }
      uiVersion = prior.ui.version;
    }
    scaffold = validateScaffoldManifest(directory, manifest, { coreVersion: metadata.version, uiVersion, coreApiVersion: sourceApi });
  } catch (error) { versionErrors.push(`Scaffold Core inválido: ${error.message}`); }

  const catalog = buildCatalog(root, config, integrationRuntime.id, { cache: false });
  const targetCatalogs = (environment.targets || []).map(id => ({ id, result: buildCatalog(root, config, id, { cache: false }) }));
  const registeredPlugins = catalog.runtimes[0]?.plugins.filter(plugin => plugin.registered) || [];
  const catalogErrors = [
    ...catalog.diagnostics.filter(item => item.severity === 'error'),
    ...targetCatalogs.flatMap(({ id, result }) => result.diagnostics.filter(item => item.severity === 'error').map(item => ({ ...item, runtime: id }))),
  ];
  const coreTestFiles = coreSpecs(root, corePackage, integrationRuntime, catalog);
  const forgeCommands = [
    command('forge-plugin-reconciliation', '.', ['scripts/verify-plugin-compatibility.mjs'], 'Compatibilidade, dependências, composição e projeções dos plugins Orbit.'),
    command('forge-canonical-projection', '.', ['tools/orbit/cli.mjs', 'shared', 'check'], 'Confirma as projeções canônicas nos runtimes de produto antes da segunda etapa.'),
    command('forge-architecture-cycles', '.', ['tools/orbit/cli.mjs', 'catalog', '--dependencies', '--verify-cycles', '--verify-boundaries'], 'Rejeita ciclos, imports locais sem resolução nas projeções e violações das fronteiras declaradas ou revisadas antes da aprovação Core.'),
  ];
  const coreCommands = [
    command('core-host-registry-contract', integrationRuntime.app, ['--import', 'tsx', '--test', '../../tools/orbit/core-scaffold.test.mjs'], 'Verifica o manifesto e o registry do host de produto.'),
    command('core-only-tests', integrationRuntime.app, ['--import', 'tsx', '--test', '--test-concurrency=1', ...coreTestFiles.map(path => `./${path}`)], 'Executa testes unitários da projeção Forge sem suítes de plugins, banco ou navegador.'),
    ...targetCatalogs.flatMap(({ id }) => {
      const app = runtimeFor(root, config, id).app;
      const api = `${app}/apps/api`;
      const binaries = `${app}/node_modules/.bin`;
      const lint = resolve(root, binaries, 'eslint');
      const tsc = resolve(root, binaries, 'tsc');
      for (const binary of [lint, tsc]) if (!existsSync(binary)) throw new Error(`Ferramenta local necessária à validação Core ausente: ${binary}`);
      return [
        { id: `${id}-api-lint`, cwd: api, executable: lint, args: ['src', '--max-warnings', '0'], reason: `Valida o lint API do runtime ${id} contra a projeção do Core atual.` },
        { id: `${id}-api-build`, cwd: api, executable: tsc, args: ['-p', 'tsconfig.json'], reason: `Compila o runtime ${id} contra a projeção do Core atual.` },
      ];
    }),
  ];
  const blockers = [
    ...coreBoundaryErrors(root, config).map(message => ({ code: 'core-native-dependency', message })),
    ...versionErrors.map(message => ({ code: 'core-version-mismatch', message })),
    ...catalogErrors.map(item => ({ code: item.code, plugin: item.plugin, message: item.message || item.code })),
  ];
  return {
    ok: blockers.length === 0,
    id: environment.id,
    name: environment.name,
    mode: 'two-stage-validation',
    source: { package: metadata.name, packageVersion: metadata.version, coreApiVersion: sourceApi.version, pluginApiVersion: sourceApi.pluginApiVersion, releaseFormat: sourceApi.releaseFormat },
    scaffold: scaffold ? { fingerprint: scaffold.fingerprint, status: 'planned' } : { status: 'blocked' },
    forge: { runtime: integrationRuntime.id, registeredPlugins: registeredPlugins.length, pluginIds: registeredPlugins.map(plugin => plugin.id).sort(), catalogDiagnostics: catalog.diagnostics.length },
    targets: targetCatalogs.map(({ id, result }) => ({ runtime: id, registeredPlugins: result.runtimes[0]?.plugins.filter(plugin => plugin.registered).map(plugin => plugin.id).sort() || [], catalogDiagnostics: result.diagnostics.length })),
    stages: [
      { id: 'forge-plugin-reconciliation', label: '1. Conciliação no Forge', commands: forgeCommands, status: blockers.length ? 'blocked' : 'planned' },
      { id: 'latest-core-compatibility', label: '2. Core canônico mais recente, sem plugins de domínio', apiVersion: sourceApi.version, coreOnlyTestCount: coreTestFiles.length, commands: coreCommands, status: blockers.length ? 'blocked' : 'planned' },
    ],
    blockers,
    verificationStatus: 'planned',
    note: 'Core é uma faixa de validação, sem aplicação servida, runtime, banco ou migração próprios.',
  };
}

/** Git-aware fixtures must not accidentally inherit an unrelated checkout. */
export function fixtureTemporaryRoot(directory=tmpdir()) {
  const withinGit = candidate => {
    for (let current=realpathSync(candidate);;current=dirname(current)) {
      try { lstatSync(join(current,'.git')); return true; }
      catch(error) { if(error.code!=='ENOENT')throw error; }
      if(current===dirname(current))return false;
    }
  };
  if(!withinGit(directory))return {directory:null,mode:'existing-temp'};
  // A separate filesystem root preserves every file in the original temporary area.
  const alternative=process.platform==='win32'?null:'/var/tmp';
  if(!alternative||!existsSync(alternative)||withinGit(alternative))throw new Error('A área temporária dos testes está dentro de um checkout Git. Configure TMPDIR em uma pasta independente.');
  return {directory:mkdtempSync(join(alternative,'orbit-core-validation-')),mode:'git-isolated-temp'};
}

function run(commandPlan, root, fixtureDirectory) {
  const cwd = commandPlan.cwd === '.' ? root : resolve(root, commandPlan.cwd);
  console.log(`\n[${commandPlan.id}] ${commandPlan.reason}`);
  const inherited=fixtureDirectory?{...process.env,TMPDIR:fixtureDirectory,TMP:fixtureDirectory,TEMP:fixtureDirectory}:process.env;
  const env = commandPlan.id === 'core-only-tests'
    ? { ...inherited, TSX_TSCONFIG_PATH: resolve(root, cwd, 'apps/api/tsconfig.json'), TSX_DISABLE_CACHE: '1' }
    : inherited;
  const executable = commandPlan.executable === 'npm' ? (process.platform === 'win32' ? 'npm.cmd' : 'npm') : commandPlan.executable;
  const result = spawnSync(executable, commandPlan.args, { cwd, env, stdio: 'inherit', timeout: 15 * 60 * 1000, windowsHide: true });
  if (result.error) return { id: commandPlan.id, status: 'failed', error: result.error.message };
  if (result.signal) return { id: commandPlan.id, status: 'failed', signal: result.signal };
  return { id: commandPlan.id, status: result.status === 0 ? 'passed' : 'failed', exitCode: result.status };
}

export async function execute(command, args, context) {
  if (args[0] !== 'verify') return executeCore(command, args, context);
  const parsed = validationActorArguments(args);
  const started = Date.now();
  const result = await executeCore(command, parsed.args, context);
  if (!parsed.actor || !parsed.args.includes('--run')) return result;
  const telemetry = await observeArchitecture(context, validationObservation(result, { core: true }), parsed.actor, Date.now() - started);
  return { ...result, telemetry };
}

async function executeCore(_command, args, { root, config }) {
  if (args[0] === 'refresh-scaffold') {
    if (args.slice(1).some(arg => arg !== '--write')) throw new Error('Use: core refresh-scaffold [--write].');
    const core = packageFor(config);
    const ui = config.sharedPackages.find(pkg => pkg.id === '@orbit/ui-source');
    if (!ui) throw new Error('Fonte canônica UI ausente.');
    const metadata = pkg => JSON.parse(readFileSync(resolve(root, pkg.path, 'package.json'), 'utf8'));
    if (metadata(core).version !== core.version || metadata(ui).version !== ui.version) throw new Error('As versões canônicas de Core/UI divergem do workspace.');
    const directory = resolve(root, core.path, 'scaffold');
    const manifest = JSON.parse(readFileSync(resolve(directory, 'product-manifest.json'), 'utf8'));
    const versions = { coreVersion: core.version, uiVersion: ui.version, coreApiVersion: JSON.parse(readFileSync(resolve(root, core.path, 'core-version.json'), 'utf8')) };
    const refreshed = refreshScaffoldManifest(directory, manifest, versions);
    const changed = JSON.stringify(manifest) !== JSON.stringify(refreshed);
    const written = changed && args.includes('--write');
    if (written) writeScaffoldManifest(directory, refreshed);
    return { ok: true, operation: 'refresh-scaffold', status: 'candidate', changed, written, versions, manifest: `${core.path}/scaffold/product-manifest.json` };
  }
  if (args[0] !== 'verify') throw new Error('Use: core verify [--run] ou core refresh-scaffold [--write].');
  const unsupported = args.filter(arg => !['verify', '--run', '--no-receipt'].includes(arg));
  if (unsupported.length) throw new Error(`Argumentos não suportados: ${unsupported.join(', ')}.`);
  const shouldRun = args.includes('--run');
  const noReceipt = args.includes('--no-receipt');
  if (shouldRun && !noReceipt) clearCoreApproval(root);
  const plan = buildCoreValidationPlan(root, config);
  if (!plan.ok) return { ...plan, verificationStatus: 'blocked' };
  if (!shouldRun) return plan;

  const before = coreApprovalSnapshot(root, config);
  const results = [];
  const fixture=fixtureTemporaryRoot();
  plan.fixtureTemporaryMode=fixture.mode;
  try {
    for (const stage of plan.stages) {
      stage.status = 'running';
      for (const task of stage.commands) {
        const result = run(task, root, fixture.directory);
        results.push(result);
        if (result.status !== 'passed') {
          stage.status = 'failed';
          plan.scaffold.status = 'blocked';
          for (const pending of plan.stages.filter(item => item.status === 'planned')) pending.status = 'blocked';
          return { ...plan, ok: false, verificationStatus: 'failed', commandResults: results };
        }
      }
      stage.status = 'passed';
    }
    const after = coreApprovalSnapshot(root, config);
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      plan.scaffold.status = 'blocked';
      return { ...plan, ok: false, verificationStatus: 'failed', commandResults: results, blockers: [...plan.blockers, { code: 'core-input-changed', message: 'Fontes de aprovação mudaram durante a validação.' }] };
    }
    if (!noReceipt) writeCoreApproval(root, after);
    plan.scaffold.status = 'passed';
    return { ...plan, verificationStatus: 'passed', commandResults: results, approvedCoreApiVersion: plan.source.coreApiVersion };
  } finally { if(fixture.directory)rmSync(fixture.directory,{recursive:true,force:true}); }
}
