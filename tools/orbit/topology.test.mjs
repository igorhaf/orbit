import test from 'node:test';
import assert from 'node:assert/strict';
import {topology,validateTargets} from './topology.mjs';

const {targets,projects}=topology();
test('T10 — scopes registrados, versões e capacidades por produto',()=>{
  assert.equal(projects.length,2);
  for (const project of projects) {
    assert.equal(project.projectEnvironmentId,project.id);
    assert.equal(project.scope,project.id);
    assert.ok(project.sharedFiles>0);
    assert.ok(project.plugins.every(p=>p.id && p.version));
    assert.equal(project.remote,null);
    assert.equal(project.externalCommit,null);
  }
  assert.notEqual(projects[0].database,projects[1].database);
  assert.notDeepEqual(projects[0].capabilities,projects[1].capabilities);
});

test('15 faixas únicas, Control fica na raiz e Core só valida',()=>{
  assert.equal(targets.length,15);
  assert.equal(topology().supervisor.branch,'main');
  assert.deepEqual(topology().supervisor.stages,['main']);
  assert.ok(targets.every(target=>target.component!=='control'));
  for (const target of targets) {
    assert.equal(target.branch,target.component+({dev:'-dev',homolog:'-hom',prod:''}[target.stage]));
    assert.equal(target.deployed,null);
    assert.equal(target.mounted,null);
    if (target.component==='core') assert.deepEqual(target.ports,[]);
  }
});

test('colisões entre estágios bloqueiam o plano',()=>{
  for (const key of ['ports','worktree','process','database','permissions','config','credentialScope','data']) {
    const copy=structuredClone(targets);
    copy[1][key]=copy[0][key];
    assert.throws(()=>validateTargets(copy),/Conflito/);
  }
});

test('nega escrita dentro do checkout e baseline desconhecida',()=>{
  assert.throws(()=>topology({directory:'products/fixture',apply:true}),/diretório irmão/);
  assert.throws(()=>topology({baseline:'refs/heads/invalid..ref'}));
});

test('Core recusa processo ativo e cada produto exige portas próprias',()=>{
  const copy=structuredClone(targets);
  copy.find(t=>t.component==='core').process='core-runtime';
  assert.throws(()=>validateTargets(copy),/Core/);
  assert.throws(()=>validateTargets([{...targets[0],ports:[]}]),/portas/);
});

test('com diretório local fornecido, reaplicar apenas verifica o inventário', {
  skip: !process.env.ORBIT_TOPOLOGY_FIXTURE
},()=>{
  const directory=process.env.ORBIT_TOPOLOGY_FIXTURE;
  const before=topology({directory});
  assert.equal(before.mode,'verified-local');
  assert.deepEqual(topology({directory,apply:true}),before);
  for (const project of before.projects) {
    const dev=before.targets.find(t=>t.id===project.id+'-dev');
    assert.ok(project.historyCount>0);
    assert.equal(dev.mounted,project.externalCommit);
    assert.equal(dev.desired,dev.mounted);
    assert.equal(dev.deployed,null);
  }
});

test('DEV e HOMOLOG reservam portas de loopback e áreas sintéticas distintas',async t=>{
  const {createServer}=await import('node:net');
  const {once}=await import('node:events');
  const {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync}=await import('node:fs');
  const {join}=await import('node:path');
  const {tmpdir}=await import('node:os');
  const temp=mkdtempSync(join(tmpdir(),'orbit-topology-'));
  t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const candidates=targets.filter(target=>target.stage!=='prod' && target.component!=='core');
  for (const target of candidates) {
    const area=join(temp,target.data);
    mkdirSync(area,{recursive:true,mode:0o700});
    writeFileSync(join(area,'synthetic'),target.database,{flag:'wx'});
    for (const port of target.ports) {
      const server=createServer();
      t.after(()=>server.close());
      server.listen(port,'127.0.0.1');
      await once(server,'listening');
    }
  }
  for (const target of candidates)
    assert.equal(readFileSync(join(temp,target.data,'synthetic'),'utf8'),target.database);
});
