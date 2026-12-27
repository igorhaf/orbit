import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checkedBackup} from './rehearse-recovery.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
test('recovery binds its index and rejects new bytes, substituted links and paths outside the release',t=>{
  const dir=mkdtempSync(join(tmpdir(),'orbit-recovery-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const name='core.bundle',path=join(dir,name),data='fixture';
  const index=JSON.stringify({schema:'orbit.recovery/1',matrix:Array(16).fill(null),base:'a'.repeat(40),
    approved:false,files:{[name]:hash(data)}});
  writeFileSync(join(dir,'recovery.json'),index);
  writeFileSync(path,data);
  assert.throws(()=>checkedBackup(dir,hash('other')),/index-mismatch/);
  const {checked}=checkedBackup(dir,hash(index));
  assert.equal(checked(name),path);
  assert.throws(()=>checked('../'+name),/unsafe-backup-name/);
  writeFileSync(path,'other');
  assert.throws(()=>checked(name),/digest-mismatch/);
  rmSync(path);
  symlinkSync('recovery.json',path);
  assert.throws(()=>checked(name),/invalid-backup-file/);
});
