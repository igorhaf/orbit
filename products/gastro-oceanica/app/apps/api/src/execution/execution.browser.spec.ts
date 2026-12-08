import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {resolve, dirname} from 'node:path';
import {existsSync} from 'node:fs';

const exec=promisify(execFile);
const safeFailure = (stderr?: string) => stderr?.match(/^FAIL (initialization|ROOT authentication|architecture contract|board creation|API validation|list creation|extra field rejection|base cards creation|context persistence|module checklist and card|conversions|plugin configuration|plugin layout shape|demand AI slots|context inheritance|status rejection|field blocking|browser validation|locate dialog|wait for contexts|wait for plugins|validate title|validate legacy panels|validate card AI|validate bounds|validate next prompt tab|validate execution tab|validate preserved configuration|validate preserved contexts): assertion failed$/m)?.[1];
const safeDialogRoute = (stderr?: string) => stderr?.match(/^FAIL dialog route: (login redirect|board route without dialog|unexpected route)$/m)?.[1];
const safeLoginSession = (stderr?: string) => stderr?.match(/^FAIL login session: (absent|rejected|valid|unknown)$/m)?.[1];
test('Forge diagnostics expose only fixed sanitized stages',()=>{
  for (const category of ['absent','rejected','valid','unknown']) {
    assert.equal(safeLoginSession(`FAIL login session: ${category}\n`),category);
    assert.equal(safeLoginSession(`FAIL login session: ${category} sensitive\n`),undefined);
  }
  assert.equal(safeLoginSession('FAIL login session: secret\n'),undefined);
  for (const category of ['login redirect','board route without dialog','unexpected route']) {
    assert.equal(safeDialogRoute(`FAIL dialog route: ${category}\n`),category);
    assert.equal(safeDialogRoute(`FAIL dialog route: ${category} sensitive\n`),undefined);
  }
  assert.equal(safeDialogRoute('FAIL dialog route: /board/secret\n'),undefined);
  assert.equal(safeFailure('FAIL context inheritance: assertion failed\n'),'context inheritance');
  assert.equal(safeFailure('FAIL context inheritance: assertion failed secret\n'),undefined);
  assert.equal(safeFailure('FAIL secret: assertion failed\n'),undefined);
  for (const stage of ['plugin configuration','plugin layout shape','demand AI slots','locate dialog','wait for contexts','wait for plugins','validate title','validate legacy panels','validate card AI','validate bounds','validate next prompt tab','validate execution tab','validate preserved configuration','validate preserved contexts']) {
    assert.equal(safeFailure(`FAIL ${stage}: assertion failed\n`),stage);
    assert.equal(safeFailure(`FAIL ${stage}: assertion failed sensitive\n`),undefined);
  }
});
test('configured and converted cards use the current interface on desktop and touch screens',{timeout:180000},async()=>{
  let directory=__dirname;
  while (!existsSync(resolve(directory,'forge/app/.orbit/validations/architecture-contract/architecture-contract.selenium.mjs'))) {
    const parent=dirname(directory);
    if (parent===directory) throw new Error('Forge browser validation: script not found');
    directory=parent;
  }
  const root=resolve(directory,'forge/app');
  // The Forge validation loads its own runtime configuration, not Workspace's.
  const env={...process.env};
  delete env.DATABASE_URL;
  delete env.JWT_SECRET;
  env.ORBIT_SELENIUM_BASE_URL=process.env.FORGE_SELENIUM_BASE_URL || 'http://127.0.0.1:3001';
  env.ORBIT_SELENIUM_API_URL=process.env.FORGE_SELENIUM_API_URL || 'http://127.0.0.1:4001';
  if (process.env.FORGE_SELENIUM_DB_HOST) env.ORBIT_SELENIUM_DB_HOST=process.env.FORGE_SELENIUM_DB_HOST;
  else delete env.ORBIT_SELENIUM_DB_HOST;
  await exec(process.execPath,[resolve(root,'.orbit/validations/architecture-contract/architecture-contract.selenium.mjs')],{
    cwd:root,env,timeout:170000,maxBuffer:1024*1024,
  }).catch((error: {stderr?: string}) => {
    const route = safeDialogRoute(error.stderr);
    if (route) {
      const session = route === 'login redirect' ? safeLoginSession(error.stderr) : undefined;
      throw new Error(`Forge browser validation: locate dialog: ${route}${session ? `; session: ${session}` : ''}`);
    }
    const stage = safeFailure(error.stderr);
    if (stage) throw new Error(`Forge browser validation: ${stage}: assertion failed`);
    const cleanup = error.stderr?.match(/^FAIL (browser cleanup|fixture cleanup|database cleanup): cleanup failed$/m);
    throw new Error(cleanup ? `Forge browser validation: ${cleanup[1]}: cleanup failed` : 'Forge browser validation: process failed');
  });
});
