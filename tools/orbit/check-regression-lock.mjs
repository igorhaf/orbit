#!/usr/bin/env node
// Offline check for the npm installation used by a DEV rehearsal. Compares
// manifests and physical resolution, without loading code from the installation.
import {createHash} from 'node:crypto';
import {existsSync, lstatSync, readFileSync, realpathSync} from 'node:fs';
import {isAbsolute, join, resolve, sep} from 'node:path';
import {pathToFileURL} from 'node:url';

function local(root, name) {
  const path = resolve(root, name);
  if (!name || isAbsolute(name) || !path.startsWith(root + sep)) throw Error('invalid-lock-path');
  return path;
}

export function checkInstallation(source, installation) {
  const root = realpathSync(installation);
  const lock = readFileSync(join(source, 'package-lock.json'));
  const {packages} = JSON.parse(lock);
  if (!packages?.[''] || Object.keys(packages).length < 2) throw Error('missing-lock-packages');
  const issues = [];
  const issue = (entry, reason) => issues.push({entry, reason});
  if (!lock.equals(readFileSync(join(root, 'package-lock.json')))) issue('package-lock.json', 'lock-drift');
  const installed = JSON.parse(readFileSync(join(root, 'node_modules/.package-lock.json'), 'utf8')).packages;
  let matched = 0, optionalAbsent = 0, workspaceLinks = 0;
  for (const [entry, expected] of Object.entries(packages)) {
    if (!entry.split('/').includes('node_modules')) {
      const name = join(entry, 'package.json');
      if (!readFileSync(local(source, name)).equals(readFileSync(local(root, name)))) issue(name, 'manifest-drift');
      continue;
    }
    const path = local(root, entry);
    if (expected.link) {
      const target = local(root, expected.resolved);
      if (!Object.hasOwn(packages, expected.resolved) || !existsSync(path) || realpathSync(path) !== target)
        issue(entry, 'workspace-target');
      else workspaceLinks++;
      continue;
    }
    const record = installed[entry];
    if (!lstatSync(path, {throwIfNoEntry:false})) {
      if (!record && (expected.optional || expected.devOptional)) optionalAbsent++;
      else issue(entry, 'missing-package');
      continue;
    }
    const manifest = join(path, 'package.json');
    if (!existsSync(manifest) || realpathSync(manifest) !== manifest) {
      issue(entry, 'unexpected-path');
      continue;
    }
    const actual = JSON.parse(readFileSync(manifest, 'utf8'));
    const name = expected.name ?? entry.split('node_modules/').at(-1);
    if (actual.name !== name || actual.version !== expected.version) issue(entry, 'package-drift');
    else if (!record || record.version !== expected.version || record.integrity !== expected.integrity)
      issue(entry, 'install-record-drift');
    else matched++;
  }
  return {ok:issues.length === 0, lock:createHash('sha256').update(lock).digest('hex'),
    matched, optionalAbsent, workspaceLinks, issues};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 4) throw Error('expected-source-and-installation');
    const result = checkInstallation(resolve(process.argv[2]), resolve(process.argv[3]));
    console.log(JSON.stringify(result));
    if (!result.ok) process.exitCode = 1;
  } catch (error) {
    console.error('Falha ao verificar dependências locais', error.code ?? error.name);
    process.exitCode = 2;
  }
}
