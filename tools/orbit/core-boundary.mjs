import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

const nativeId = '@orbit/native-source';
const nativeOnly = /^src\/(?:(?:alexa-orbit|calendar|cloudflare-tunnel|delivery|dropbox|github|google|mail|planner)\/|plugins\/(?:ai|cms|codex-ide|records|vault|external-project-spider)\b|execution\/(?:codex-|execution\.(?:controller|service)|executor-composition|provider-process|forge-run-service-client|local-tool-executor))/;

function matches(paths, file, specifier) {
  const path = join(dirname(file), specifier);
  const stem = path.replace(/\.[mc]?js$/, '');
  return paths.has(path) || ['.ts', '.tsx', '.js', '.d.ts', '.mjs', '/index.ts', '/index.tsx']
    .some(extension => paths.has(stem + extension));
}

// Check both locations. A projection may be renamed or change directories.
// Forge may consume Core, but a Core module must never import its consumer.
export function coreBoundaryErrors(root, config) {
  const native = config.sharedPackages.find(p => p.id === nativeId);
  if (!native) return []; // pre-split release
  const core = config.sharedPackages.find(p => p.id === '@orbit/core-source');
  const forge = config.runtimes.find(r => r.id === 'dev');
  if (native.path !== forge.app + '/packages/orbit-native') return ['Pacote nativo fora do Forge.'];
  const ts = createRequire(resolve(root, forge.app, 'apps/api/package.json'))('typescript');
  const sources = new Set(native.files.map(f => f.source));
  const targets = new Set(native.files.map(f => f.target));
  const errors = [];
  for (const {source, target} of core.files) {
    if (sources.has(source) || targets.has(target) || nativeOnly.test(source)) {
      errors.push('Módulo nativo no Core — ' + source);
    }
    if (!/\.[cm]?[tj]sx?$/.test(source)) continue;
    const text = readFileSync(resolve(root, core.path, source), 'utf8');
    const imports = ts.preProcessFile(text, true, true).importedFiles;
    for (const {fileName: name} of imports) {
      if (name === nativeId || name.startsWith(nativeId + '/') ||
          (name.startsWith('.') && (matches(sources, source, name) || matches(targets, target, name)))) {
        errors.push('Dependência do Core no Forge — ' + source + ' → ' + name);
      }
    }
  }
  return errors;
}
