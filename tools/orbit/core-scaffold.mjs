import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve, relative, sep } from 'node:path';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// Include names and bytes, including additions and removals, without following links.
export function coreApprovalSnapshot(root, config) {
  const core = config.sharedPackages.filter(p => p.id === '@orbit/core-source');
  const ui = config.sharedPackages.filter(p => p.id === '@orbit/ui-source');
  const forge = config.runtimes.filter(r => r.id === 'dev');
  if (core.length !== 1 || ui.length !== 1 || forge.length !== 1) throw new Error('Fontes Core/UI ou Forge inválidas para aprovação.');
  const entries = {};
  function walk(path) {
    const rel = relative(root, path).split(sep).join('/');
    if (!rel || rel.startsWith('../') || rel === '..') throw new Error('Fonte de aprovação fora do checkout.');
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) throw new Error(`Link simbólico na fonte de aprovação: ${rel}`);
    if (stat.isDirectory()) {
      for (const name of readdirSync(path).sort()) {
        // Runtime session and local state are not approval inputs. Skip the
        // entry before lstat so even a temporary session symlink is not followed.
        if (rel.endsWith('/.orbit') && ['sessions', 'local', 'cache', 'validations'].includes(name)) continue;
        if (['node_modules', '.git', 'dist', '.next', 'coverage', '.turbo', '.cache'].includes(name) || name.startsWith('.next-') || name === '.env' || name.startsWith('.env.') || name.endsWith('.tsbuildinfo')) continue;
        walk(join(path, name));
      }
    } else if (stat.isFile()) entries[rel] = digest(readFileSync(path));
    else throw new Error(`Fonte de aprovação não regular: ${rel}`);
  }
  const paths = [core[0].path, ui[0].path, 'orbit.workspace.json', 'tools/orbit', 'scripts', 'package.json'];
  for (const pkg of config.sharedPackages) if (pkg.id === '@orbit/native-source') paths.push(pkg.path);
  // Runtime source trees include physical API and web plugins and the projected
  // Core, so adding or removing a file also invalidates the receipt.
  for (const runtime of config.runtimes) {
    for (const suffix of ['apps/api', 'apps/web', 'plugins', 'orbit.shared-lock.json', 'package.json', 'package-lock.json']) {
      const path = `${runtime.app}/${suffix}`;
      try { lstatSync(resolve(root, path)); paths.push(path); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
  }
  for (const path of paths) {
    const absolute = resolve(root, path);
    // Check intermediate components too; lstat on the final component is insufficient.
    let current = resolve(root);
    for (const part of relative(current, absolute).split(sep)) {
      if (part === '..' || !part) throw new Error('Caminho de aprovação inválido.');
      current = join(current, part);
      if (lstatSync(current).isSymbolicLink()) throw new Error(`Link simbólico na fonte de aprovação: ${path}`);
    }
    walk(absolute);
  }
  const versions = { core: core[0].version, ui: ui[0].version, coreApi: JSON.parse(readFileSync(resolve(root, core[0].path, 'core-version.json'), 'utf8')) };
  const commitBase = execFileSync('git', ['rev-parse', '--verify', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  return { fingerprint: digest(JSON.stringify(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b)))), versions, commitBase };
}

function evidencePath(root, create = false) {
  let directory = resolve(root);
  for (const part of ['.orbit', 'validations']) {
    directory = join(directory, part);
    try { const stat = lstatSync(directory); if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Diretório de evidência inválido ou link simbólico.'); }
    catch (error) { if (error.code !== 'ENOENT' || !create) throw error; mkdirSync(directory); }
  }
  const path = join(directory, 'core-latest.json');
  try { const stat = lstatSync(path); if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Evidência inválida ou link simbólico.'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  return path;
}

export function clearCoreApproval(root) {
  try { rmSync(evidencePath(root)); } catch (error) { if (error.code !== 'ENOENT') throw error; }
}

export function writeCoreApproval(root, snapshot) {
  const path = evidencePath(root, true);
  const temporary = `${path}.${process.pid}.${Math.random().toString(16).slice(2)}.tmp`;
  try {
    writeFileSync(temporary, JSON.stringify({ format: 1, status: 'passed', timestamp: new Date().toISOString(), ...snapshot }) + '\n', { flag: 'wx', mode: 0o600 });
    evidencePath(root);
    renameSync(temporary, path);
  } finally { rmSync(temporary, { force: true }); }
}

export function requireCoreApproval(root, config) {
  let evidence;
  try { evidence = JSON.parse(readFileSync(evidencePath(root), 'utf8')); }
  catch (error) { throw new Error(`Evidência de aprovação Core ausente ou inválida: ${error.message}`); }
  const current = coreApprovalSnapshot(root, config);
  if (evidence.format !== 1 || evidence.status !== 'passed' || !Number.isFinite(Date.parse(evidence.timestamp)) || evidence.fingerprint !== current.fingerprint || evidence.commitBase !== current.commitBase || JSON.stringify(evidence.versions) !== JSON.stringify(current.versions)) throw new Error('Evidência de aprovação Core inválida ou desatualizada.');
  return evidence;
}

// Inventory the actual physical artifact, including untracked files. A manifest
// cannot authorize links or silently omit files added after its creation.
export function inventoryScaffold(directory) {
  const root = resolve(directory);
  const result = {};
  function walk(path, relative = '') {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) throw new Error(`Link simbólico no scaffold: ${relative || '.'}`);
    if (stat.isDirectory()) {
      for (const name of readdirSync(path).sort()) {
        if (name === '.git' || name === 'node_modules') throw new Error(`Diretório proibido no scaffold: ${name}`);
        walk(join(path, name), relative ? `${relative}/${name}` : name);
      }
    } else if (stat.isFile()) {
      if (relative !== 'product-manifest.json') result[relative] = digest(readFileSync(path));
    } else throw new Error(`Arquivo não regular no scaffold: ${relative}`);
  }
  walk(root);
  return result;
}

const scaffoldModules = ['src/access/privileges.ts', 'src/access/profile-simulation-core.ts', 'src/access/environment-inventory-auth.ts', 'src/plugins/contract.ts', 'src/execution/types.ts'];

function inventoryScaffoldModules(directory, declared) {
  const sourceFiles = {};
  for (const path of Object.keys(declared || {})) {
    if (!scaffoldModules.includes(path)) throw new Error(`Módulo Core não autorizado no scaffold: ${path}`);
    const file = join(dirname(directory), path);
    if (!lstatSync(file).isFile() || lstatSync(file).isSymbolicLink()) throw new Error(`Módulo Core inválido: ${path}`);
    sourceFiles[path] = digest(readFileSync(file));
  }
  if (declared && scaffoldModules.some(path => !sourceFiles[path])) throw new Error('Inventário de módulos Core incompleto.');
  return sourceFiles;
}

/** Refresh candidate hashes and versions without approving a changed file set. */
export function refreshScaffoldManifest(directory, manifest, versions) {
  if (!manifest || manifest.format !== 1 || manifest.status !== 'candidate' || manifest.source !== '@orbit/core-source') throw new Error('Manifesto de scaffold inválido.');
  const files = inventoryScaffold(directory);
  if (!manifest.files || JSON.stringify(Object.keys(files).sort()) !== JSON.stringify(Object.keys(manifest.files).sort())) throw new Error('A composição do scaffold mudou; revise explicitamente os arquivos declarados.');
  const sourceFiles = inventoryScaffoldModules(directory, manifest.sourceFiles);
  const candidate = { ...manifest, ...versions, files, ...(manifest.sourceFiles ? { sourceFiles } : {}) };
  validateScaffoldManifest(directory, candidate, versions);
  return candidate;
}

export function writeScaffoldManifest(directory, manifest) {
  const path = join(directory, 'product-manifest.json');
  const temporary = `${path}.${process.pid}.${Math.random().toString(16).slice(2)}.tmp`;
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Manifesto de scaffold inválido.');
  try {
    writeFileSync(temporary, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx', mode: stat.mode & 0o777 });
    renameSync(temporary, path);
  } finally { rmSync(temporary, { force: true }); }
}

export function validateScaffoldManifest(directory, manifest, versions) {
  if (!manifest || manifest.format !== 1 || manifest.status !== 'candidate' || manifest.source !== '@orbit/core-source') throw new Error('Manifesto de scaffold inválido.');
  if (!versions || manifest.coreVersion !== versions.coreVersion || manifest.uiVersion !== versions.uiVersion || (versions.coreApiVersion && JSON.stringify(manifest.coreApiVersion) !== JSON.stringify(versions.coreApiVersion))) throw new Error('Versões Core/UI do scaffold desatualizadas.');
  const actual = inventoryScaffold(directory);
  const declared = manifest.files;
  if (!declared || Array.isArray(declared) || typeof declared !== 'object' || !Object.keys(actual).length) throw new Error('Inventário do scaffold inválido.');
  const actualNames = Object.keys(actual).sort();
  const declaredNames = Object.keys(declared).sort();
  if (JSON.stringify(actualNames) !== JSON.stringify(declaredNames) || actualNames.some(name => actual[name] !== declared[name])) throw new Error('Hashes ou arquivos do scaffold desatualizados.');
  const sourceFiles = inventoryScaffoldModules(directory, manifest.sourceFiles);
  for (const [path, hash] of Object.entries(sourceFiles)) if (manifest.sourceFiles[path] !== hash) throw new Error(`Hash de módulo Core desatualizado: ${path}`);
  // Bind every manifest field, including metadata not used by validation, to
  // the evidence fingerprint. Otherwise a later manifest edit can retain the
  // fingerprint of a previously verified artifact.
  return { files: actual, sourceFiles, fingerprint: digest(JSON.stringify({ manifest, files: actual, sourceFiles })) };
}
