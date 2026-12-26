import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {checkInstallation} from './check-regression-lock.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'orbit-npm-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const source = join(root, 'source'), app = join(root, 'dev');
  const put = (file, value) => {
    mkdirSync(dirname(file), {recursive:true});
    writeFileSync(file, JSON.stringify(value));
  };
  const pkg = {version:'1.0.0', integrity:'example'};
  const packages = {'':{}, 'apps/api':{}, 'node_modules/api':{link:true, resolved:'apps/api'},
    'node_modules/library':pkg, 'node_modules/extra':{optional:true, version:'2.0.0'}};
  for (const path of [app, source]) {
    put(join(path, 'package-lock.json'), {packages});
    put(join(path, 'package.json'), {name:'root'});
    put(join(path, 'apps/api/package.json'), {name:'api'});
  }
  put(join(app, 'node_modules/.package-lock.json'), {packages:{'node_modules/library':pkg}});
  const library = join(app, 'node_modules/library');
  put(join(library, 'package.json'), {name:'library',version:pkg.version});
  symlinkSync('../apps/api', join(app, 'node_modules/api'));
  return {app, source, library, put, check:() => checkInstallation(source, app)};
}

test('accept the approved workspace link and an absent optional package', t => {
  const {check} = fixture(t);
  const {ok, matched, optionalAbsent, workspaceLinks} = check();
  assert.deepEqual([ok, matched, optionalAbsent, workspaceLinks], [true,1,1,1]);
});

test('refuse a changed installation even when the npm record still agrees', t => {
  const {app, library, put, check} = fixture(t);
  put(join(library, 'package.json'), {name:'library',version:'2.0.0'});
  assert.equal(check().issues[0].reason, 'package-drift');
  rmSync(library, {recursive:true});
  assert.equal(check().issues[0].reason, 'missing-package');
  symlinkSync(join(app, 'apps/api'), library);
  assert.equal(check().issues[0].reason, 'unexpected-path');
});

test('detect workspace, lock and installation metadata drift separately', t => {
  const {app, put, check} = fixture(t);
  put(join(app, 'package-lock.json'), {});
  put(join(app, 'apps/api/package.json'), {name:'other'});
  put(join(app, 'node_modules/.package-lock.json'), {packages:{}});
  rmSync(join(app, 'node_modules/api'));
  const result = check();
  assert.equal(result.ok, false);
  assert.deepEqual(result.issues.map(row => row.reason),
    ['lock-drift','manifest-drift','workspace-target','install-record-drift']);
});
