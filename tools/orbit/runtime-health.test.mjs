import test from 'node:test';
import assert from 'node:assert/strict';
import { compareMigrationLedger, compareProductRegistry, assessRuntimeHealth } from './runtime-health.mjs';

test('migration observation preserves accepted checksum changes and historical applied versions', () => {
  const a = 'a'.repeat(64), b = 'b'.repeat(64), c = 'c'.repeat(64);
  const expected = new Map([['001_a.sql',a],['002_b.sql',b],['003_c.sql',c]]);
  const applied = [{version:'001_a.sql',checksum:a},{version:'002_b.sql',checksum:c},{version:'099_old.sql',checksum:b}];
  const result = compareMigrationLedger(expected, applied, (name, previous, current) => name==='002_b.sql' && previous===c && current===b);
  assert.deepEqual(result, {status:'divergent',expectedCount:3,appliedCount:3,missing:['003_c.sql'],mismatches:[],acceptedReplacements:['002_b.sql'],extraApplied:['099_old.sql']});
  assert.deepEqual(compareMigrationLedger(expected,applied).mismatches,['002_b.sql']);
  assert.equal(compareMigrationLedger(new Map([['001_a.sql',a]]),applied).status,'aligned');
});

test('product registry binds runtime identity, path, ports and loopback addresses', () => {
  const runtime = {id:'dev',app:'forge/app',webPort:3001,apiPort:4001};
  const app = {id:'orbit-dev',path:'forge/app',webPort:3001,apiPort:4001,webUrl:'http://127.0.0.1:3001',apiUrl:'http://127.0.0.1:4001/health'};
  assert.equal(compareProductRegistry([runtime],[app]).status,'aligned');
  assert.equal(compareProductRegistry([runtime],[{...app,apiPort:4000}]).status,'divergent');
  assert.equal(compareProductRegistry([runtime],[{...app,apiUrl:'https://elsewhere.invalid/health'}]).status,'divergent');
  assert.equal(compareProductRegistry([runtime],[app,app]).duplicates,true);
  assert.equal(compareProductRegistry([runtime],[]).entries[0].status,'missing');
});

test('runtime health distinguishes missing installation evidence from observed divergence', () => {
  const registry={status:'aligned',otherApplications:[]}, isolation={status:'distinct'};
  const state={serviceHealth:{status:'available',api:{status:'available'},web:{status:'available'}},databaseState:{migrations:{status:'aligned'}},core:{status:'aligned'},livePluginState:{status:'available',versionDifferences:[],configurationComparison:{status:'not-compared'},lifecycleComparison:{status:'not-compared'}}};
  assert.equal(assessRuntimeHealth(registry,isolation,[state]),'not-verified');
  state.livePluginState.lifecycleComparison={status:'divergent'};
  assert.equal(assessRuntimeHealth(registry,isolation,[state]),'divergent');
  state.livePluginState.lifecycleComparison={status:'aligned'};
  state.livePluginState.configurationComparison={status:'compared-visible-overrides',differingOverrideIds:[]};
  state.livePluginState.lifecycle={status:'available',versionDifferences:[]};
  assert.equal(assessRuntimeHealth(registry,isolation,[state]),'aligned');
});
