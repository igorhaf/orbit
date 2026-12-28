import {readStableRoots} from '../tools/orbit/stable-sources.mjs';
import {architectureReviews} from '../tools/orbit/architecture/runtime-ownership.mjs';
import {createHash} from 'node:crypto';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {buildCatalog} from '../tools/orbit/catalog.mjs';
import {inspectReleaseShared} from '../tools/orbit/shared.mjs';

const root = resolve(import.meta.dirname, '..');
const errors = [];
try {
  const announcer = readFileSync(resolve(root, 'packages/orbit-ui/src/components/navigation-announcer.tsx'), 'utf8');
  for (const contract of ['role="status"', 'aria-live="polite"', 'aria-atomic="true"', 'watchNavigationHeading']) {
    if (!announcer.includes(contract)) errors.push(`Anúncio compartilhado de navegação não cumpre o contrato ${contract}`);
  }
} catch {
  errors.push('Componente compartilhado de anúncio de navegação ausente');
}
const revisionHistory = readFileSync(resolve(root, 'packages/orbit-ui/src/components/card-revision-history.tsx'), 'utf8');
for (const token of ['--orbit-accent', '--orbit-accent-soft', '--orbit-accent-deep', '--orbit-accent-dark']) {
  if (!revisionHistory.includes(`var(${token})`)) errors.push(`histórico compartilhado de revisões não usa o token ${token}`);
}
const workspaceManifest = JSON.parse(readFileSync(resolve(root, 'orbit.workspace.json'), 'utf8'));
// Historical hashes may be stale, but malformed references invalidate the whole PSR inventory.
try {
  architectureReviews(root, workspaceManifest);
} catch (error) {
  errors.push(error.message);
}
const stable = readStableRoots(root);
const persistedRuntimeIds = { forge: 'dev', workspace: 'prod' };
const productsDirectory = workspaceManifest.productsDirectory || 'products';
const environments = workspaceManifest.runtimes.map(({id}) => id === 'dev' ? 'forge' : id === 'prod' ? 'workspace' : id);
const runtimeApp = (environment) => {
  const runtimeId = persistedRuntimeIds[environment] || environment;
  const runtime = workspaceManifest.runtimes?.find((item) => item.id === runtimeId);
  if (!runtime?.app) throw new Error(`${environment}: runtime ${runtimeId} ausente de orbit.workspace.json`);
  return resolve(root, runtime.app);
};
const productProfile = (environment) => resolve(root, productsDirectory, environment, 'product.profile.json');
const seenRuntimePorts = new Map();
const seenDatabases = new Map();
for (const environment of environments) {
  const runtimeId = persistedRuntimeIds[environment] || environment;
  const runtime = workspaceManifest.runtimes?.find(item => item.id === runtimeId);
  if (!runtime) {
    errors.push(`${environment}: runtime ${runtimeId} ausente de orbit.workspace.json`);
    continue;
  }
  const expectedApp = ['forge', 'workspace'].includes(environment)
    ? stable[environment]
    : `${productsDirectory}/${environment}/app`;
  if (runtime.app !== expectedApp) {
    errors.push(`${environment}: caminho físico ${runtime.app} não corresponde ao runtime do produto`);
  }
  try {
    const architecture = readFileSync(resolve(runtimeApp(environment), 'apps/api/src/orbit-architecture.ts'), 'utf8');
    const identitySource = /export\s*\{[^}]*\borbitContextRuntime\b[^}]*\}\s*from\s*['"]\.\/runtime-identity['"]/.test(architecture)
      ? readFileSync(resolve(runtimeApp(environment), 'apps/api/src/runtime-identity.ts'), 'utf8')
      : architecture;
    const declaredRuntime = identitySource.match(/export\s+const\s+orbitContextRuntime\s*=\s*['"]([^'"]+)['"]/)?.[1];
    if (declaredRuntime !== runtimeId) {
      errors.push(`${environment}: orbitContextRuntime deve ser ${runtimeId}, encontrado ${declaredRuntime || 'ausente'}`);
    }
  } catch {
    errors.push(`${environment}: contrato API ausente para verificar orbitContextRuntime`);
  }
  try {
    const exampleEnv = readFileSync(resolve(runtimeApp(environment), '.env.example'), 'utf8');
    const databaseUrlValue = exampleEnv.match(/^DATABASE_URL=(.*)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, '');
    if (!databaseUrlValue) throw new Error('DATABASE_URL ausente');
    const databaseName = decodeURIComponent(new URL(databaseUrlValue).pathname.replace(/^\//, ''));
    if (!databaseName) throw new Error('nome de banco ausente');
    const databaseKey = databaseName.toLocaleLowerCase('en-US');
    const previousDatabase = seenDatabases.get(databaseKey);
    if (previousDatabase) errors.push(`${environment}: banco de exemplo compartilhado com ${previousDatabase}`);
    else seenDatabases.set(databaseKey, environment);
    if (['rumo', 'gastro-oceanica'].includes(environment)) {
      const profile = JSON.parse(readFileSync(productProfile(environment), 'utf8'));
      if (profile.database?.name !== databaseName) errors.push(`${environment}: database.name do perfil não corresponde ao DATABASE_URL de exemplo`);
    }
  } catch {
    errors.push(`${environment}: configuração de exemplo não comprova um banco isolado`);
  }
  for (const [kind, port] of [['web', runtime.webPort], ['api', runtime.apiPort]]) {
    if (!Number.isInteger(port) || port < 1024 || port > 65535) errors.push(`${environment}: porta ${kind} inválida`);
    const previous = seenRuntimePorts.get(port);
    if (previous) errors.push(`${environment}: porta ${port} duplicada com ${previous}`);
    else seenRuntimePorts.set(port, `${environment}/${kind}`);
  }
  const devManagerPath = resolve(runtimeApp(environment), 'scripts/orbit-dev-manager.mjs');
  if (existsSync(devManagerPath)) {
    const devManager = readFileSync(devManagerPath, 'utf8');
    if (!/loadRuntimeHostConfig\(root,/.test(devManager)
      || /API_PORT\s*:\s*['"]4001['"]|PORT\s*:\s*['"]3001['"]/.test(devManager)) {
      errors.push(`${environment}: orbit-dev-manager deve carregar as portas do runtime, sem usar defaults Forge`);
    }
  }
  try {
    const appPackage = JSON.parse(readFileSync(resolve(runtimeApp(environment), 'package.json'), 'utf8'));
    const webPackage = JSON.parse(readFileSync(resolve(runtimeApp(environment), 'apps/web/package.json'), 'utf8'));
    if (appPackage.scripts?.dev !== 'node ../../tools/orbit/native-dev.mjs') {
      errors.push(`${environment}: npm run dev deve usar o launcher isolado do runtime`);
    }
    if (webPackage.scripts?.dev !== 'next dev --hostname 127.0.0.1') {
      errors.push(`${environment}: Next dev deve ficar limitado ao loopback`);
    }
  } catch {
    errors.push(`${environment}: scripts de desenvolvimento não puderam ser verificados`);
  }
  try {
    const webConfig = readFileSync(resolve(runtimeApp(environment), 'apps/web/next.config.ts'), 'utf8');
    const proxyFallbacks = [...webConfig.matchAll(/process\.env\.ORBIT_API_PROXY_URL\s*\|\|\s*['"](http:\/\/127\.0\.0\.1:\d+)['"]/g)];
    if (proxyFallbacks.length !== 1 || proxyFallbacks[0][1] !== `http://127.0.0.1:${runtime.apiPort}`) {
      errors.push(`${environment}: fallback do proxy Web deve apontar para a API isolada na porta ${runtime.apiPort}`);
    }
  } catch {
    errors.push(`${environment}: configuração Web ausente para verificar o proxy da API isolada`);
  }
  if (['rumo', 'gastro-oceanica'].includes(environment)) {
    const profile = JSON.parse(readFileSync(productProfile(environment), 'utf8'));
    if (profile.id !== environment || profile.ports?.web !== runtime.webPort || profile.ports?.api !== runtime.apiPort) {
      errors.push(`${environment}: portas do perfil não correspondem ao runtime configurado`);
    }
  }
}
if (!Array.isArray(workspaceManifest.portReservations)) {
  errors.push('orbit.workspace.json: portReservations precisa ser uma lista');
} else {
  for (const reservation of workspaceManifest.portReservations) {
    if (!Number.isInteger(reservation?.port) || reservation.port < 1024 || reservation.port > 65535
      || typeof reservation.owner !== 'string' || !reservation.owner.trim()) {
      errors.push('orbit.workspace.json: reserva de porta inválida');
      continue;
    }
    const previous = seenRuntimePorts.get(reservation.port);
    if (previous) errors.push(`porta reservada ${reservation.port} também é usada por ${previous}`);
    else seenRuntimePorts.set(reservation.port, `reserva ${reservation.owner}`);
  }
}
const relativeLuminance = (hex) => {
  const channels = hex.slice(1).match(/.{2}/g)?.map(channel => parseInt(channel, 16) / 255);
  if (!channels || channels.length !== 3 || channels.some(channel => Number.isNaN(channel))) return null;
  const [r, g, b] = channels.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrastRatio = (foreground, background) => {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  if (a === null || b === null) return null;
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};
const productIdentity = {
  forge: { name: 'Orbita Forge', accent: '#b54708' },
  workspace: { name: 'Orbita Workspace', accent: '#0c66e4' },
  'gastro-oceanica': {
    name: 'Gastro Oceânica', accent: '#087f8c', icon: '/brand-gastro-oceanica.svg', defaultBranding: 'defaultGastroBranding', seedResolver: 'resolveGastroBrandingSeed',
    semanticTokens: {
      light: { selector: 'html[data-orbit-product="gastro-oceanica"]', values: { '--orbit-brand': '#176d70', '--orbit-brand-strong': '#124e50', '--orbit-brand-soft': '#e3f2ef', '--orbit-focus': '#ad7347', '--orbit-product-surface': '#f5f8f6' } },
      dark: { selector: 'html[data-theme="dark"][data-orbit-product="gastro-oceanica"]', values: { '--orbit-brand': '#2c7f82', '--orbit-brand-strong': '#81d5d8', '--orbit-brand-soft': '#183b3d', '--orbit-product-surface': '#1d2125' } },
    },
    interactiveRemaps: ['[class~="bg-[#0c66e4]"]', '[class~="text-[#0c66e4]"]', '[class~="border-[#0c66e4]"]'],
    contrastPairs: [
      ['texto claro', '#124e50', '#ffffff', 4.5],
      ['texto escuro', '#81d5d8', '#1d2125', 4.5],
      ['botão claro', '#176d70', '#ffffff', 4.5],
      ['botão escuro', '#2c7f82', '#ffffff', 4.5],
      ['foco claro', '#ad7347', '#f5f8f6', 3],
      ['foco escuro', '#ad7347', '#1d2125', 3],
    ],
  },
  rumo: {
    name: 'Rumo', accent: '#a84332', icon: '/brand-rumo.svg', defaultBranding: 'defaultRumoBranding', seedResolver: 'resolveRumoBrandingSeed',
    semanticTokens: {
      light: { selector: 'html[data-orbit-product="rumo"]', values: { '--orbit-brand': '#a84332', '--orbit-brand-strong': '#7e3124', '--orbit-brand-soft': '#fae9e4', '--orbit-focus': '#805318' } },
      dark: { selector: 'html[data-theme="dark"][data-orbit-product="rumo"]', values: { '--orbit-brand': '#ef8e78', '--orbit-brand-strong': '#ffd0c4', '--orbit-brand-soft': '#482621', '--orbit-focus': '#f4c57a' } },
    },
    interactiveRemaps: [
      '[class~="hover:text-[#0c66e4]"]', '[class~="hover:border-[#0c66e4]"]',
      '[class~="focus:border-[#0c66e4]"]', '[class~="focus-visible:ring-[#6554c0]"]',
    ],
    contrastPairs: [
      ['texto claro', '#7e3124', '#ffffff', 4.5],
      ['botão claro', '#a84332', '#ffffff', 4.5],
      ['texto escuro', '#ffd0c4', '#1d2125', 4.5],
      ['botão escuro', '#281613', '#ef8e78', 4.5],
      ['foco claro', '#805318', '#f7fbfa', 3],
      ['foco escuro', '#f4c57a', '#1d2125', 3],
    ],
  },
};
for (const [environment, identity] of Object.entries(productIdentity).filter(([id]) => environments.includes(id))) {
  const app = runtimeApp(environment);
  try {
    const layout = readFileSync(resolve(app, 'apps/web/app/layout.tsx'), 'utf8');
    const styles = readFileSync(resolve(app, 'apps/web/app/globals.css'), 'utf8');
    const cardDialog = readFileSync(resolve(app, 'apps/web/components/card-dialog.tsx'), 'utf8');
    const accentSelector = `html[data-orbit-product="${environment}"]`;
    const accentBlocks = [...styles.matchAll(new RegExp(`${accentSelector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'g'))];
    const accentDeclarations = accentBlocks.map(match => match[1]).join(';');
    for (const token of ['--orbit-accent', '--orbit-accent-soft', '--orbit-accent-deep', '--orbit-accent-dark']) {
      if (!accentDeclarations.includes(`${token}:`)) errors.push(`${environment}: falta token de acento ${token}`);
    }
    if (!cardDialog.includes('SectionChoiceGroup') || !cardDialog.includes('value={visibleTab}')) {
      errors.push(`${environment}: diálogo do cartão não usa o seletor de seções acessível da Orbita`);
    }
    if (!layout.includes(`data-orbit-product="${environment}"`)) errors.push(`${environment}: layout sem identidade explícita de produto`);
    if (!styles.includes(`html[data-orbit-product="${environment}"] { --orbit-accent: ${identity.accent};`)
      || !styles.includes('background-color: var(--orbit-accent) !important;')
      || !styles.includes('color: var(--orbit-accent-deep) !important;')) {
      errors.push(`${environment}: tokens de identidade não controlam os componentes Orbita compartilhados`);
    }
    for (const [mode, contract] of Object.entries(identity.semanticTokens || {})) {
      const selector = contract.selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      // Product CSS may spread one selector across several rules; inspect every matching block for late token overrides.
      const blocks = [...styles.matchAll(new RegExp(`${selector}\\s*\\{([^}]*)\\}`, 'g'))];
      const block = blocks.map(match => match[1]).join(';');
      for (const [property, expected] of Object.entries(contract.values)) {
        const actual = block.match(new RegExp(`${property}:\\s*([^;]+)`))?.[1]?.trim().toLowerCase();
        if (actual !== expected) errors.push(`${environment}: token semântico ${property} do tema ${mode} diverge da identidade de produto`);
      }
    }
    for (const selector of identity.interactiveRemaps || []) {
      if (!styles.includes(selector)) errors.push(`${environment}: estado interativo não remapeia a identidade base: ${selector}`);
    }
    for (const [label, foreground, background, minimum] of identity.contrastPairs || []) {
      const ratio = contrastRatio(foreground, background);
      if (ratio === null || ratio < minimum) {
        errors.push(`${environment}: contraste de ${label} abaixo de ${minimum}:1${ratio === null ? '' : ` (atual ${ratio.toFixed(2)}:1)`}`);
      }
    }
    const brandPath = resolve(app, 'apps/web/components/branding.tsx');
    const apiBrandPath = resolve(app, 'apps/api/src/branding.ts');
    if (environment === 'workspace' || environment === 'safdoulas') {
      const shell = readFileSync(resolve(app, 'apps/web/components/orbit-shell-ui.tsx'), 'utf8');
      const hasProductBrand = environment === 'workspace'
        ? shell.includes("const productLabel = 'Orbita Workspace'") && shell.includes('{productLabel}</span>')
        : shell.includes(`sm:inline">${identity.name}</span>`);
      if (!hasProductBrand) errors.push(`${environment}: cabeçalho exibe a marca genérica da Orbita`);
    } else {
      const brand = readFileSync(brandPath, 'utf8');
      const apiBrand = readFileSync(apiBrandPath, 'utf8');
      const brandingName = new RegExp(`app_name\\s*:\\s*['\"]${identity.name}['\"]`);
      const defaultsPath = resolve(app, 'apps/api/src/branding-defaults.ts');
      const apiDefaults = existsSync(defaultsPath) ? readFileSync(defaultsPath, 'utf8') : apiBrand;
      const webDefaults = /import\s*\{[^}]*\bdefaultBrand\b[^}]*\}\s*from\s*['"]\.\/branding-defaults['"]/.test(brand)
        ? readFileSync(resolve(app, 'apps/web/components/branding-defaults.ts'), 'utf8')
        : brand;
      if (!brandingName.test(webDefaults) || !brandingName.test(apiDefaults)) {
        errors.push(`${environment}: marca de fallback frontend/API não corresponde ao produto`);
      }
      if (webDefaults.includes(`app_name:'Orbit'`) || apiDefaults.includes(`app_name:'Orbit'`)) errors.push(`${environment}: fallback de branding ainda usa nome genérico Orbit`);
      if (identity.defaultBranding) {
        const seed = readFileSync(resolve(app, 'apps/api/src/seed.ts'), 'utf8');
        const seedIdentity = /import\s*\{\s*databaseSeedPolicy\s*\}\s*from\s*['"]\.\/seed-host-policy['"]/.test(seed)
          ? readFileSync(resolve(app, 'apps/api/src/seed-host-policy.ts'), 'utf8')
          : seed;
        const sharesDefaultBranding = apiBrand.includes(identity.defaultBranding) ||
          (apiBrand.includes('defaultInstanceBranding') && new RegExp(`export\\s+const\\s+defaultInstanceBranding\\s*=\\s*${identity.defaultBranding}\\b`).test(apiDefaults));
        if (!sharesDefaultBranding || !apiBrand.includes("from './branding-defaults'")
          || !seedIdentity.includes(identity.seedResolver) || !seed.includes('WHERE NOT instance_branding.login_content_customized')
          || !seed.includes('app_name=EXCLUDED.app_name') || !seed.includes('icon_kind=EXCLUDED.icon_kind')
          || !seed.includes('custom_icon_data=EXCLUDED.custom_icon_data')) {
          errors.push(`${environment}: defaults do seed/API não compartilham a marca ou não preservam personalização ROOT`);
        }
      }
      if (identity.icon && (!webDefaults.includes(identity.icon) || !readFileSync(resolve(app, 'apps/web/public', identity.icon.slice(1)), 'utf8').includes('<svg'))) {
        errors.push(`${environment}: ícone padrão de produto ausente ou não integrado`);
      }
    }
  } catch {
    errors.push(`${environment}: identidade visual incompleta ou arquivos de produto ausentes`);
  }
}
for (const environment of environments) {
  try {
    const layout = readFileSync(resolve(runtimeApp(environment), 'apps/web/app/layout.tsx'), 'utf8');
    const announcesNavigation = layout.includes('<NavigationAnnouncer') || layout.includes('<BrandAwareNavigationAnnouncer');
    if (!announcesNavigation) {
      errors.push(`${environment}: o shell não inclui o anúncio acessível de navegação`);
    }
    const brandingRuntimes = ['forge', 'suinda', 'gastro-oceanica', 'rumo'];
    if (brandingRuntimes.includes(environment) && !layout.includes('<BrandAwareNavigationAnnouncer')) {
      errors.push(`${environment}: o anúncio deve acompanhar o nome configurado do produto`);
    }
    if (brandingRuntimes.includes(environment)) {
      const branding = readFileSync(resolve(runtimeApp(environment), 'apps/web/components/branding.tsx'), 'utf8');
      if (!branding.includes('export function BrandAwareNavigationAnnouncer') || !branding.includes("from './navigation-announcer'") || !branding.includes('<NavigationAnnouncer productName={')) {
        errors.push(`${environment}: wrapper de anúncio não transmite o nome da marca configurada`);
      }
      if (!layout.includes("import { BrandAwareNavigationAnnouncer") || !layout.includes("from '@/components/branding';")) {
        errors.push(`${environment}: o shell não importa seu wrapper de marca para o anúncio`);
      }
    } else if (!layout.includes("import { NavigationAnnouncer } from '@/components/navigation-announcer';")) {
      errors.push(`${environment}: o shell não importa o componente compartilhado de anúncio`);
    }
    if (environment === 'workspace' && !layout.includes('productName="Orbita Workspace"')) {
      errors.push('workspace: o anúncio de navegação deve usar a identidade Orbita Workspace');
    }
    if (environment === 'safdoulas' && !layout.includes('productName="Safdoulas"')) {
      errors.push('safdoulas: o anúncio de navegação deve usar a identidade Safdoulas');
    }
  } catch {
    errors.push(`${environment}: layout Web ausente para verificar anúncio de navegação`);
  }
}
for (const environment of environments) {
  const mainPath = resolve(runtimeApp(environment), 'apps/api/src/main.ts');
  try {
    const main = readFileSync(mainPath, 'utf8');
    const importsCodeDevelopment = main.includes("import {softwareDevelopmentPlugin} from './plugins/software-development/software-development.plugin';");
    const registersCodeDevelopment = main.includes('registry.register(softwareDevelopmentPlugin)');
    const allowed = environment === 'forge' || environment === 'workspace';
    if (importsCodeDevelopment !== allowed || registersCodeDevelopment !== allowed) {
      errors.push(`${environment}: software-development deve ser registrado somente no Forge e no Workspace`);
    }
  } catch {
    errors.push(`${environment}: bootstrap de API ausente para validar a composição dos plugins`);
  }
}
try {
  const policyPath = resolve(root, stable.core, 'src/domain/runtime-capabilities.ts');
  const policy = readFileSync(policyPath, 'utf8');
  const runtimeSet = policy.match(/const CODE_DEVELOPMENT_RUNTIME_IDS\s*=\s*new Set\(\[([^\]]*)\]\)/);
  const pluginSet = policy.match(/const CODE_DEVELOPMENT_PLUGIN_IDS\s*=\s*new Set\(\[([^\]]*)\]\)/);
  const values = (match) => match?.[1].match(/['"]([^'"]+)['"]/g)?.map(value => value.slice(1, -1)).sort() || null;
  const allowedRuntimeIds = ['dev', 'prod'];
  const codePluginIds = ['codex-ide', 'local-tools', 'software-development'];
  if (!runtimeSet || JSON.stringify(values(runtimeSet)) !== JSON.stringify(allowedRuntimeIds)) {
    errors.push('Política canônica de IA deve permitir código somente nos IDs persistidos dev/prod');
  }
  if (!pluginSet || JSON.stringify(values(pluginSet)) !== JSON.stringify(codePluginIds)) {
    errors.push('Política canônica de IA deve limitar o bloqueio de programação aos plugins codex-ide, local-tools e software-development');
  }
} catch {
  errors.push('Política canônica de IA ausente ou ilegível');
}
try {
  const config = workspaceManifest;
  const catalog = buildCatalog(root, config);
  for (const diagnostic of catalog.diagnostics) {
    const scope = diagnostic.runtime || diagnostic.runtimes?.join('/') || 'cross-runtime';
    errors.push(`Catálogo de plugins ${scope}: ${diagnostic.code}${diagnostic.plugin ? ` (${diagnostic.plugin})` : ''}`);
  }
  const registered = new Map(catalog.runtimes.map(runtime => [runtime.id, new Set(runtime.plugins.filter(plugin => plugin.registered).map(plugin => plugin.id))]));
  const forgeRuntime=catalog.runtimes.find(runtime=>runtime.id==='dev');
  // Legacy presence and cardinality remain mandatory. The catalog checks each binding.
  const gastroContract=forgeRuntime?.externalContracts?.find(item=>item.id==='gastro-oceanica-domain-contracts');
  if(!gastroContract||gastroContract.sourceRuntime!=='gastro-oceanica'||gastroContract.ownership!=='product'||gastroContract.execution!=='not-installed-in-forge')errors.push('Forge: contratos de domínio Gastro ausentes ou marcados como executáveis no Forge');
  else if(!Array.isArray(gastroContract.plugins)||gastroContract.plugins.length!==7)errors.push('Forge: o contrato Gastro precisa enumerar os quatro plugins de domínio e três subplugins de composição');
  const workspacePlugins = registered.get('prod');
  const codePlugins = new Set(['codex-ide', 'local-tools', 'software-development']);
  for (const runtimeId of workspaceManifest.runtimes.map(runtime => runtime.id).filter(id => !['dev', 'prod'].includes(id))) {
    for (const pluginId of codePlugins) if (registered.get(runtimeId)?.has(pluginId)) {
      errors.push(`${runtimeId}: plugin de desenvolvimento de código registrado (${pluginId})`);
    }
    try {
      const layout = readFileSync(resolve(runtimeApp(runtimeId), 'apps/web/app/layout.tsx'), 'utf8');
      if (layout.includes('OrbitCodexIdeSidebar') || layout.includes('codex-ide-sidebar')) {
        errors.push(`${runtimeId}: painel Codex de desenvolvimento está montado no shell assistivo`);
      }
    } catch {
      errors.push(`${runtimeId}: layout raiz ausente para verificar a montagem do painel Codex`);
    }
    try {
      const main = readFileSync(resolve(runtimeApp(runtimeId), 'apps/api/src/main.ts'), 'utf8');
      if (main.includes('CodexIdeController') || main.includes('CodexIdeService')) {
        errors.push(`${runtimeId}: controller/service Codex está registrado no bootstrap assistivo`);
      }
    } catch {
      errors.push(`${runtimeId}: bootstrap API ausente para verificar o controller Codex`);
    }
  }
  const comparePluginSet = (runtimeId, expected, reason) => {
    const actual = registered.get(runtimeId);
    if (!actual) { errors.push(`${runtimeId}: catálogo registrado ausente`); return; }
    const missing = [...expected].filter(plugin => !actual.has(plugin)).sort();
    const unexpected = [...actual].filter(plugin => !expected.has(plugin)).sort();
    if (missing.length || unexpected.length) {
      errors.push(`${runtimeId}: composição de plugins diverge de ${reason}; ausentes=[${missing.join(',')}], extras=[${unexpected.join(',')}]`);
    }
  };
  if (workspacePlugins) {
    const excludedForProducts = new Set([
      'adope-site', 'codex-ide', 'environment-management', 'local-tools', 'platform-operations', 'software-development',
      'workspace-cards', 'workspace-prompt', 'workspace-settings', 'workspace-vault',
    ]);
    const rumoPlugins = new Set([...workspacePlugins].filter(plugin => !excludedForProducts.has(plugin)));
    // Meta's assistant and Trello are Rumo-only integrations; Gastro has no AI capabilities.
    const rumoOnlyPlugins = new Set([
      'external-project-spider', 'meta-whatsapp-assistant', 'rumo-assistant', 'rumo-finance',
      'rumo-marketplace-cards', 'rumo-nutrition', 'rumo-olx', 'rumo-settings', 'rumo-tasks-cards', 'trello',
    ]);
    for (const plugin of rumoOnlyPlugins) rumoPlugins.add(plugin);
    for (const runtimeId of workspaceManifest.runtimes.map(runtime => runtime.id).filter(id => !['dev', 'rumo'].includes(id))) {
      if (registered.get(runtimeId)?.has('trello')) errors.push(`${runtimeId}: o plugin Trello está registrado fora do Rumo`);
    }
    const gastroExcludedPlugins = new Set([
      ...rumoOnlyPlugins, 'ai', 'alexa-orbit', 'prompts', 'settings', 'vault',
      'workspace-cards', 'workspace-prompt', 'workspace-settings', 'workspace-vault',
    ]);
    const gastroPlugins = new Set([...rumoPlugins].filter(plugin => !gastroExcludedPlugins.has(plugin)));
    // Only the unchanged pre-split host still registers Alexa disabled.
    // New compositions must omit it entirely because it depends on AI.
    if (registered.has('gastro-oceanica')) {
      const bootstrap = readFileSync(resolve(runtimeApp('gastro-oceanica'), 'apps/api/src/main.ts'));
      const legacy = createHash('sha256').update(bootstrap).digest('hex') === 'ab8cc428985c4409459ab4b4ba9a612f4a58d046d9467bc3610a1f8796f27280';
      if (legacy && workspacePlugins.has('alexa-orbit')) gastroPlugins.add('alexa-orbit');
      else if (/alexa-orbit|AlexaOrbit|ORBIT_VOICE_OPERATIONS/i.test(bootstrap.toString())) {
        errors.push('Gastro Oceânica: integração Alexa montada em produto sem IA');
      }
    }
    for (const plugin of ['annotations', 'gastro-clinic', 'gastro-finance', 'gastro-inventory', 'gastro-reports', 'gastro-recent-records', 'gastro-units', 'gastro-upcoming-appointments']) gastroPlugins.add(plugin);
    if (registered.has('rumo')) comparePluginSet('rumo', rumoPlugins, 'plugins comuns do Workspace sem wrappers próprios e capacidades de engenharia');
    if (registered.has('gastro-oceanica')) comparePluginSet('gastro-oceanica', gastroPlugins, 'Workspace menos capacidades de engenharia e plugins de domínio Gastro');
  } else errors.push('Workspace: catálogo registrado ausente para derivar as composições dos produtos');
  const shared = inspectReleaseShared({root, config});
  for (const diagnostic of shared.diagnostics) errors.push(`${diagnostic.path || diagnostic.package}: ${diagnostic.message}`);
  for (const projection of shared.projections) errors.push(`Projeção desatualizada: ${projection.path}`);
  for (const lock of shared.locks) errors.push(`Lock compartilhado desatualizado: ${lock.path}`);
} catch (error) {
  errors.push(`Fontes compartilhadas: ${error.message}`);
}
try {
  const sectionChoices = readFileSync(resolve(root, 'packages/orbit-ui/src/components/section-choice-group.tsx'), 'utf8');
  if (!sectionChoices.includes('role="group"') || !sectionChoices.includes('aria-pressed={selected}')) {
    errors.push('O componente canônico de escolhas de seção não expõe grupo e estado selecionado acessíveis');
  }
} catch {
  errors.push('Componente canônico de escolhas de seção ausente');
}
const sharedFiles = [
  'apps/api/core-version.json',
  'apps/api/src/plugins/core-compatibility.ts',
  'apps/api/src/plugins/contract.ts',
  'apps/api/src/plugins/sdk.ts',
  'apps/api/src/execution/registries.ts',
  'apps/api/src/application/plugin-registry.ts',
  'apps/api/src/domain/plugin-manifest.ts',
  'apps/api/src/ports/plugin-registry.ts',
  'apps/api/src/plugins/records/records.service.ts',
  'apps/api/src/plugins/records/records.controller.ts',
  'apps/api/src/plugins/records/catalog.ts',
  'apps/api/src/plugins/records/documents.ts',
  'apps/api/src/keyring-crypto.ts',
  'apps/api/src/data-protector.ts',
  'apps/api/src/workspaces/workspace-branding.ts',
  'apps/api/src/workspaces/workspace-branding.spec.ts',
  'apps/web/components/modal.tsx',
  'apps/web/plugins/workspaces/WorkspaceBrandingSettings.tsx',
];

for (const relativePath of sharedFiles) {
  const contents = environments.map((environment) => {
    const path = resolve(runtimeApp(environment), relativePath);
    try {
      return readFileSync(path, 'utf8');
    } catch {
      errors.push(`${environment}: arquivo ausente ${relativePath}`);
      return null;
    }
  });
  if (contents.some((value) => value !== null) && new Set(contents).size > 1) {
    errors.push(`Conteúdo divergente entre runtimes: ${relativePath}`);
  }
}

try {
  const canonical = readFileSync(resolve(root, stable.core, 'src/plugins/notification-contract.ts'), 'utf8');
  for (const field of ['kind: string', 'title: string', 'body?: string', 'boardId?: string | null', 'cardId?: string | null', 'targetUrl?: string | null']) {
    if (!canonical.includes(field)) errors.push(`Contrato comum de notificações sem o campo obrigatório: ${field}`);
  }
  if (/\b(?:dueAt|workspaceId)\??:/.test(canonical)) errors.push('Contrato comum de notificações contém campos exclusivos de produto');
  for (const environment of environments) {
    const api = resolve(runtimeApp(environment), 'apps/api/src/plugins');
    const projected = readFileSync(resolve(api, 'notification-contract.ts'), 'utf8');
    const plugin = readFileSync(resolve(api, 'notifications.ts'), 'utf8');
    const contract = readFileSync(resolve(api, 'contract.ts'), 'utf8');
    if (projected !== canonical) errors.push(`${environment}: projeção do contrato de notificações diverge do Core`);
    if (!contract.includes('import("./notification-contract").PluginNotificationInput')) errors.push(`${environment}: contrato de plugins não usa o payload comum de notificações`);
    if (environment === 'suinda') {
      if (!plugin.includes('PluginNotificationInput as OrbitPluginNotificationInput') ||
          !/PluginNotificationInput\s*=\s*OrbitPluginNotificationInput\s*&\s*\{[^}]*dueAt\?: string \| null;[^}]*workspaceId\?: string \| null;/.test(plugin)) {
        errors.push('suinda: extensão local de workspace/prazo não está explícita');
      }
    } else {
      const useCases = readFileSync(resolve(api, '../application/notification-delivery.ts'), 'utf8');
      const ports = readFileSync(resolve(api, '../ports/notification-delivery.ts'), 'utf8');
      if (!/export type \{\s*PluginNotificationInput\s*\} from ['"]\.\/notification-contract['"];/.test(plugin)) {
        errors.push(`${environment}: payload local não preserva exatamente o contrato comum`);
      }
      if (!/import \{\s*publishPluginNotification,\s*type PluginNotificationInput\s*\} from ['"]\.\.\/plugins\/notification-contract['"];/.test(useCases) ||
          !useCases.includes('publishPluginNotification(pluginId,userId,input,this.publicationStore)') ||
          !/import type \{\s*PluginNotificationInput,\s*PluginNotificationPublication\s*\} from ['"]\.\.\/plugins\/notification-contract['"];/.test(ports)) {
        errors.push(`${environment}: caso de uso e porta não preservam o publicador e payload comuns de notificações`);
      }
    }
  }
} catch (error) {
  errors.push(`Contrato de notificações: ${error.message}`);
}

for (const environment of environments) {
  const app = runtimeApp(environment);
  const base = resolve(app, 'apps/api/src');
  const checks = [
    ['plugins/contract.ts', /coreCompatibility\?: import\(["']\.\.\/domain\/core-compatibility-policy["']\)\.CoreCompatibility/],
    ['plugins/sdk.ts', /assertCoreCompatibility\(definition\)/],
    ['execution/registries.ts', /assertCoreCompatibility\s*,[\s\S]*super\(runtimeId,\s*registryHost\(observeOperation\)\)/],
    ['application/plugin-registry.ts', /this\.host\.assertCoreCompatibility\(plugin\)/],
    ['execution/execution.service.ts', /@Inject\(PLUGIN_REGISTRY\)/],
    ['execution/execution.service.ts', /@Inject\(EXECUTION_FEATURES\)/],
    ['main.ts', /provide:\s*EXECUTION_FEATURES,\s*useExisting:\s*FeaturesService/],
    ['main.ts', /provide:\s*PLUGIN_REGISTRY,\s*useExisting:\s*PluginRegistry/],
    ['access/access.ts', /export \* from ['"]\.\/access-engine['"]/],
    ['access/access-engine.ts', /export \* from ['"]\.\.\/adapters\/access-engine['"]/],
    ['access/access-engine.ts', /export \{AccessGuard\} from ['"]\.\.\/api\/access\.guard['"]/],
    ['adapters/access-engine.ts', /class AccessService extends AccessAuthority/],
    ['api/access.guard.ts', /new AccessAdmission\(/],
    ['application/access-engine.ts', /registerRecordPermissionProvider\(/],
    ['application/access-engine.ts', /authorizeRecord\(/],
    ['adapters/access-engine.ts', /withProfileSimulationPluginExamples\(/],
    ['adapters/access-engine.ts', /simulatedDemoContext\(/],
    ['application/access-engine.ts', /(?:async )?(?:simulationContext|profileSimulationContext)\((?:actor|user):string\)/],
    ['application/access-engine.ts', /demo_context/],
  ];
  for (const [relativePath, pattern] of checks) {
    try {
      if (!pattern.test(readFileSync(resolve(base, relativePath), 'utf8'))) {
        errors.push(`${environment}: integração de compatibilidade ausente em ${relativePath}`);
      }
    } catch {
      errors.push(`${environment}: arquivo ausente ${relativePath}`);
    }
  }
  for (const [relativePath, pattern] of [
    ['apps/web/components/ui.tsx', /export\s*\{\s*Modal\s*,\s*useConfirmModal\s*\}\s*from\s*['"]\.\/modal['"]/],
  ]) {
    try {
      if (!pattern.test(readFileSync(resolve(app, relativePath), 'utf8'))) {
        errors.push(`${environment}: modal desacoplado não integrado em ${relativePath}`);
      }
    } catch {
      errors.push(`${environment}: arquivo ausente ${relativePath}`);
    }
  }
  try {
    const ui = readFileSync(resolve(app, 'apps/web/components/ui.tsx'), 'utf8');
    const shellUi = readFileSync(resolve(app, 'apps/web/components/orbit-shell-ui.tsx'), 'utf8');
    const inboxUi = readFileSync(resolve(app, 'apps/web/components/orbit-inbox-panel.tsx'), 'utf8');
    const api = readFileSync(resolve(app, 'apps/web/lib/api-client.ts'), 'utf8');
    const session = readFileSync(resolve(app, 'apps/web/lib/session.ts'), 'utf8');
    const pluginAvailability = readFileSync(resolve(app, 'apps/web/lib/plugin-availability.ts'), 'utf8');
    if (!/(?:export \{[^}]*\bAppHeader\b|export function AppHeader\b)/.test(ui) || !/(?:export \{[^}]*\bWorkspaceSidebar\b|export function WorkspaceSidebar\b)/.test(ui)
      || !/export function AppHeader\b/.test(shellUi) || !/export function WorkspaceSidebar\b/.test(shellUi)
      || !/export function InboxPanel\b/.test(inboxUi)) {
      errors.push(`${environment}: fachada e módulos desacoplados da interface Orbit não preservam os exports públicos`);
    }
    for (const [label, valid] of [
      ['presença do ator ROOT durante a simulação', /is_root_actor/.test(shellUi)],
      ['seletor de perfil no header', /<select\b/.test(shellUi) && /Simular perfil/i.test(shellUi)],
      ['retorno explícito para ROOT', /Voltar a ROOT/.test(shellUi)],
      ['cabeçalho de simulação no cliente API', /X-Orbit-Profile-Simulation/.test(session)],
      ['envio do cabeçalho nas chamadas API', /profileSimulationHeaders\(\)|orbitApiHeaders\(\)/.test(api)],
      ['evento canônico ao trocar perfil ROOT', /new Event\(['"]orbit:profile-simulation-changed['"]\)/.test(session)],
      ['atualização da navegação após trocar perfil', /addEventListener\(['"]orbit:profile-simulation-changed['"]/.test(pluginAvailability)
        && /removeEventListener\(['"]orbit:profile-simulation-changed['"]/.test(pluginAvailability)],
      ['avaliação compartilhada de permissões ROOT e simulação', /import\s*\{\s*hasEffectivePermission\s*\}\s*from\s*['"]\.\/permissions['"]/.test(pluginAvailability)
        && /const permitted\s*=\s*\(permission:\s*string\)\s*=>\s*hasEffectivePermission\(state\.user,\s*permission\)/.test(pluginAvailability)],
      ['reautenticação do socket com o perfil simulado atual', /JSON\.stringify\((?:profileSimulationSocketAuth|orbitSocketAuth)\(\)\)|(?:const|let)\s+\w*(?:Key|Signature)\s*=\s*JSON\.stringify\(auth\)/.test(pluginAvailability)],
    ]) {
      if (!valid) errors.push(`${environment}: contrato de simulação ROOT sem ${label}`);
    }
  } catch {
    errors.push(`${environment}: cliente ou header ausente para simulação ROOT`);
  }
  for (const relativePath of ['apps/api/src/domain/environment-settings.ts', '.env.example']) {
    const path = resolve(app, relativePath);
    try {
      const contents = readFileSync(path, 'utf8');
      if (!contents.includes('ORBIT_DATA_ENCRYPTION_KEY')) {
        errors.push(`${environment}: configuração da chave de dados ausente em ${relativePath}`);
      }
      if (!contents.includes('ORBIT_DOCUMENT_SCANNER_URL')) {
        errors.push(`${environment}: configuração do scanner ausente em ${relativePath}`);
      }
    } catch {
      errors.push(`${environment}: arquivo ausente ${relativePath}`);
    }
  }

  try {
    const seed = readFileSync(resolve(app, 'apps/api/src/seed.ts'), 'utf8');
    const example = readFileSync(resolve(app, '.env.example'), 'utf8');
    if (!/await ensureBootstrapRoot\(pool\)/.test(seed) || /\$2[aby]\$\d{2}\$/.test(seed)) {
      errors.push(`${environment}: seed deve usar bootstrap genérico sem credencial histórica`);
    }
    for (const key of ['ORBIT_BOOTSTRAP_ROOT_NAME', 'ORBIT_BOOTSTRAP_ROOT_EMAIL', 'ORBIT_BOOTSTRAP_ROOT_PASSWORD']) {
      if (!example.includes(`${key}=`)) errors.push(`${environment}: exemplo de bootstrap sem ${key}`);
    }
  } catch {
    errors.push(`${environment}: arquivos de bootstrap genérico ausentes`);
  }

  const identityIntegrations = [
    ['apps/api/src/main.ts', /registry\.register\(workspaceBrandingPlugin\)/],
    ['apps/api/src/main.ts', /WorkspaceBrandingService/],
    ['apps/api/src/main.ts', /WorkspaceBrandingController,PublicWorkspaceBrandingController/],
    ['apps/api/package.json', /src\/workspaces\/workspace-branding\.spec\.ts/],
  ];
  if (environment === 'gastro-oceanica') {
    identityIntegrations.push(['apps/web/app/access/page.tsx', /<GastroUnitsAdmin\s*\/>/]);
  } else {
    identityIntegrations.push(['apps/web/plugins/workspaces/WorkspacesPage.tsx', /<WorkspaceBrandingSettings\b/]);
  }
  for (const [relativePath, pattern] of identityIntegrations) {
    try {
      if (!pattern.test(readFileSync(resolve(app, relativePath), 'utf8'))) {
        errors.push(`${environment}: identidade genérica de workspace não integrada em ${relativePath}`);
      }
    } catch {
      errors.push(`${environment}: arquivo ausente ${relativePath}`);
    }
  }
  try {
    const migrations = readdirSync(resolve(app, 'apps/api/sql/migrations'));
    const migration = migrations.find((name) => /^\d+_workspace_branding\.sql$/.test(name));
    if (!migration) {
      errors.push(`${environment}: migration de identidade de workspace ausente`);
    } else {
      const sql = readFileSync(resolve(app, 'apps/api/sql/migrations', migration), 'utf8');
      for (const [label, pattern] of [
        ['tabela', /CREATE TABLE IF NOT EXISTS workspace_branding/],
        ['isolamento por workspace', /workspace_id uuid PRIMARY KEY REFERENCES workspaces\(id\) ON DELETE CASCADE/],
        ['unicidade de domínio', /UNIQUE INDEX IF NOT EXISTS workspace_branding_custom_domain_unique/],
        ['estado consistente de verificação', /workspace_branding_domain_state/],
      ]) {
        if (!pattern.test(sql)) errors.push(`${environment}: migration de identidade sem ${label}`);
      }
      if (/safdoulas|suindá|suinda/i.test(sql)) errors.push(`${environment}: migration genérica de identidade contém referência específica de produto`);
    }
  } catch {
    errors.push(`${environment}: diretório de migrations ausente`);
  }
  for (const relativePath of [
    'apps/api/src/workspaces/workspace-branding.ts',
    'apps/api/src/workspaces/workspace-branding.controller.ts',
    'apps/api/src/workspaces/workspace-branding.definition.ts',
    'apps/api/src/adapters/workspace-branding.ts',
    'apps/api/src/application/workspace-branding.ts',
    'apps/api/src/domain/workspace-branding.ts',
    'apps/api/src/infrastructure/workspace-branding-store.ts',
    'apps/api/src/ports/workspace-branding.ts',
    'apps/web/plugins/workspaces/WorkspaceBrandingSettings.tsx',
    'apps/web/components/modal.tsx',
  ]) {
    const contents = readFileSync(resolve(app, relativePath), 'utf8');
    if (/safdoulas|suindá|suinda/i.test(contents)) {
      errors.push(`${environment}: código genérico de identidade contém referência específica de produto em ${relativePath}`);
    }
  }
}

for (const environment of environments.filter(id => !['forge', 'workspace'].includes(id))) {
  try {
    const app = runtimeApp(environment);
    const projectConfig = readFileSync(resolve(app, '.orbit/orbit.yaml'), 'utf8');
    const filesystemPlugin = readFileSync(resolve(app, '.orbit/plugins/filesystem.yaml'), 'utf8');
    if (!/^permissions:\s*\[filesystem\.read\]\s*$/m.test(projectConfig)
      || /(?:^|\n)(?:default_executor|execution|agents|skills|rules|knowledge):/m.test(projectConfig)
      || /filesystem\.write|process\.execute/.test(projectConfig)) {
      errors.push(`${environment}: projeto assistivo expõe permissões ou contextos de desenvolvimento de código`);
    }
    if (!/^actions:\s*\[read\]\s*$/m.test(filesystemPlugin)) {
      errors.push(`${environment}: plugin de arquivos assistivo deve expor somente leitura`);
    }
  } catch {
    errors.push(`${environment}: configuração assistiva do projeto ausente`);
  }
}

if (errors.length) {
  console.error(errors.map((error) => `- ${error}`).join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Contratos alinhados em ${workspaceManifest.runtimes.length} runtimes; verificações funcionais de produto em ${environments.length}.`);
}
