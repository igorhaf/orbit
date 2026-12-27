import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,randomBytes} from 'node:crypto';
import {chmodSync,linkSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,statSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {provision} from './provision-control-git.mjs';
import {readSettings} from '../control/native-settings.mjs';

function fixture(t){
  const base=mkdtempSync(join(tmpdir(),'orbit-provision-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const setup=join(base,'control-git-setup'),target=join(base,'control-git');
  const file=join(setup,'settings.json'),pending=join(setup,'pending.json');
  const run=(...args)=>provision(base,args);
  const pairs=[generateKeyPairSync('ed25519'),generateKeyPairSync('ed25519')];
  const pem=pair=>pair.publicKey.export({type:'spki',format:'pem'});
  const pins=pairs.map(({publicKey})=>createHash('sha256').update(publicKey.export({type:'spki',format:'der'})).digest('hex'));
  const config={port:19123,approver:pem(pairs[0]),supervisor:pem(pairs[1]),
    credentials:{operator:randomBytes(32).toString('hex'),observer:randomBytes(32).toString('hex')},
    coordination:{host:'/var/run/postgresql',database:'fixture',user:'fixture',port:5432}};
  const write=(changes={})=>writeFileSync(file,JSON.stringify({...config,...changes}),{mode:0o600});
  return {base,setup,target,file,pending,run,pins,config,write};
}

test('offline setup preserves an empty inbox, checks role pins and publishes private files together',t=>{
  const {run,pins,config,write,target,setup,pending}=fixture(t);
  assert.deepEqual(run('--prepare'),{prepared:true,settingsPresent:false,installed:false});
  assert.equal(statSync(setup).mode&0o777,0o700);
  assert.equal(statSync(pending).mode&0o777,0o600);
  assert.throws(()=>run('--inspect'),/unexpected-setup-files/);
  write();
  assert.equal(run('--prepare').settingsPresent,true);
  const expected={approver:pins[0],supervisor:pins[1]};
  assert.deepEqual(run('--inspect'),{...expected,installed:false});
  assert.throws(()=>run('--install',pins[1],pins[0]),/wrong-authorities/);
  const inode=statSync(setup).ino;
  assert.deepEqual(run('--install',...pins),{...expected,installed:true});
  assert.equal(statSync(target).ino,inode);
  assert.deepEqual(readSettings(target).config,config);
  assert.deepEqual(JSON.parse(readFileSync(join(target,'pending.json'))),[]);
  assert.throws(()=>run('--install',...pins),/already-provisioned/);
  assert.throws(()=>run('--prepare'),/already-provisioned/);
});

test('rejects untrusted inputs and preserves existing data',t=>{
  const {run,pins,config,write,target,setup,pending}=fixture(t);
  run('--prepare');
  const privatePem=generateKeyPairSync('ed25519').privateKey.export({type:'pkcs8',format:'pem'});
  const x25519=generateKeyPairSync('x25519').publicKey.export({type:'spki',format:'pem'});
  for(const invalid of [{approver:privatePem},{supervisor:x25519},{approver:config.supervisor},{key:privatePem},
    {credentials:{...config.credentials,observer:config.credentials.operator}},
    {coordination:{...config.coordination,password:'extra'}},{coordination:{...config.coordination,host:'localhost'}}]){
    write(invalid);
    assert.throws(()=>run('--install',...pins));
  }
  write();
  writeFileSync(pending,'[{}]');
  assert.throws(()=>run('--prepare'),/nonempty-inbox/);
  assert.throws(()=>run('--install',...pins),/nonempty-inbox/);
  assert.equal(readFileSync(pending,'utf8'),'[{}]');
  writeFileSync(pending,'[]');
  writeFileSync(join(setup,'extra'),'');
  assert.throws(()=>run('--install',...pins),/unexpected-setup-files/);
  mkdirSync(target);
  assert.throws(()=>run('--install',...pins),/already-provisioned/);
});

test('rejects links, permissive modes, Git trees and a preexisting destination symlink',t=>{
  const {base,run,file,write,target,setup}=fixture(t);
  run('--prepare');
  write();
  chmodSync(file,0o644);
  assert.throws(()=>run('--inspect'),/invalid-control-file/);
  chmodSync(file,0o600);
  chmodSync(setup,0o755);
  assert.throws(()=>run('--inspect'),/invalid-control-directory/);
  chmodSync(setup,0o700);
  const outside=join(base,'other');
  renameSync(file,outside);
  symlinkSync(outside,file);
  assert.throws(()=>run('--inspect'),{code:'ELOOP'});
  renameSync(file,join(base,'link'));
  linkSync(outside,file);
  assert.throws(()=>run('--inspect'),/invalid-control-file/);
  symlinkSync(join(base,'missing'),target);
  assert.throws(()=>run('--prepare'),/already-provisioned/);
  mkdirSync(join(base,'.git'));
  assert.throws(()=>run('--prepare'),/already-provisioned/);
  writeFileSync(join(base,'.git','HEAD'),'ref: refs/heads/main\n');
  assert.throws(()=>run('--prepare'),/git-tree/);
});

test('operator setup imports only distinct public authorities and issues independent transport secrets once',t=>{
  const {base,setup,run,config,file,pins}=fixture(t);
  run('--prepare');
  const first=join(base,'approver.pem'),second=join(base,'supervisor.pem');
  writeFileSync(first,config.approver);
  writeFileSync(second,generateKeyPairSync('ed25519').privateKey.export({type:'pkcs8',format:'pem'}));
  assert.throws(()=>run('--configure',first,second),/public-key-required/);
  assert.throws(()=>run('--configure',first,first),/invalid-control-settings/);
  assert.throws(()=>statSync(file),{code:'ENOENT'});
  writeFileSync(second,config.supervisor);
  const response=run('--configure',first,second);
  assert.deepEqual(response,{approver:pins[0],supervisor:pins[1],installed:false});
  const {config:prepared}=readSettings(setup);
  assert.equal(statSync(file).mode&0o777,0o600);
  assert.equal(prepared.coordination.user,'orbit_control_git');
  assert.equal(prepared.coordination.port,5433);
  assert.notEqual(prepared.credentials.operator,prepared.credentials.observer);
  assert.throws(()=>run('--configure',first,second));
  assert.deepEqual(readSettings(setup).config,prepared);
  for(const change of [{host:'/tmp'},{port:5432},{database:'postgres'},{user:'postgres'}]){
    writeFileSync(file,JSON.stringify({...prepared,coordination:{...prepared.coordination,...change}}));
    assert.throws(()=>run('--inspect'),/invalid-coordination-pool/);
  }
});
