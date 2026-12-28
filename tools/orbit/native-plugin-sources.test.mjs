import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pluginSources} from './native-plugin-sources.mjs';
import {loadNativeDevConfig} from './workspace-config.mjs';

const root=resolve(import.meta.dirname,'../..');
test('each plugin file is resolved in its own host, including variants of the same path',()=>{
  const config=loadNativeDevConfig(root);
  const rows=pluginSources(root,config);
  const controllers=rows.filter(r=>r.target==='apps/api/src/plugins/codex-ide/codex-ide.controller.ts');
  assert.deepEqual(controllers.map(r=>r.host).sort(),['forge','workspace']);
  for(const row of controllers)assert.ok(row.source.includes('/plugins/codex-ide/api/'+row.host+'/'));
  const native=config.sharedPackages.find(p=>p.id==='@orbit/native-source');
  const index=native.files.findIndex(file=>file.target===controllers[0].target);
  const [file]=native.files.splice(index,1);
  assert.throws(()=>pluginSources(root,config),/sem origem versionada/);
  native.files.push(file,file);
  assert.throws(()=>pluginSources(root,config),/Mais de uma origem/);
});
