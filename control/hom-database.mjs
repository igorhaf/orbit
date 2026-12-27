// An offline database may be built before promotion, but only a completed
// Control transition can make that exact cluster the active HOM profile.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {closeSync,constants,fstatSync,lstatSync,openSync,readdirSync,readSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {check,privateDirectory} from './stage-layout.mjs';

export function candidatePlan(hom,dev,step){
  check(hom.stage==='hom'&&dev.stage==='dev'&&hom.component===dev.component&&
    hom.namespace==='HOMOLOG'&&dev.namespace==='DEV'&&hom.slot===hom.component+'-hom'&&
    step?.component===hom.component&&step.changed===true&&step.from==='dev'&&step.to==='hom'&&
    dev.commit!==hom.commit,'invalid-hom-candidate');
  for(const [plan,row] of [[dev,step.source],[hom,step.destination]]){
    check(row&&['component','stage','branch','commit','tree'].every(k=>plan[k]===row[k]),'candidate-ref-drift');
  }
  // Only SQL comes from DEV. Never copy a DEV database or its connection settings.
  return {...hom,commit:dev.commit,tree:dev.tree};
}

// Hash relative names, file types, permissions and bytes. No links, special
// files or external tablespaces. Pin the result outside the candidate.
export function clusterDigest(home){
  privateDirectory(home);
  const hash=createHash('sha256'),buffer=Buffer.alloc(128*1024);
  function walk(dir){
    for(const name of readdirSync(join(home,dir)).sort()){
      const path=join(dir,name),file=join(home,path),stat=lstatSync(file);
      check(stat.uid===process.getuid()&&!(stat.mode&0o7022),'unsafe-candidate-owner');
      hash.update(JSON.stringify([path,stat.mode,stat.isDirectory()?null:stat.size])+'\n');
      if(stat.isDirectory()){walk(path);continue;}
      check(stat.isFile()&&stat.nlink===1,'unsafe-candidate-entry');
      const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
      try{
        const before=fstatSync(fd);
        check(before.dev===stat.dev&&before.ino===stat.ino&&before.size===stat.size,'candidate-file-changed');
        let total=0,n;
        while((n=readSync(fd,buffer,0,buffer.length,null))>0){hash.update(buffer.subarray(0,n));total+=n;}
        const after=fstatSync(fd);
        check(total===stat.size&&after.ctimeMs===stat.ctimeMs,'candidate-file-changed');
      }finally{closeSync(fd);}
    }
  }
  walk('');
  return hash.digest('hex');
}

export function verifyCandidate(home,pin,plan,record){
  check(isDeepStrictEqual(plan,record.plan)&&record.schema==='orbit.native-stage/1'&&
    plan.stage==='hom'&&record.isolationVerified===true,'candidate-profile-drift');
  check(/^[a-f0-9]{64}$/.test(pin)&&clusterDigest(home)===pin,'candidate-digest-mismatch');
}

export function installAbsent(source,target){
  const before=lstatSync(source);
  privateDirectory(source);
  check(!lstatSync(target,{throwIfNoEntry:false}),'stage-already-exists');
  execFileSync('/usr/bin/mv',['--no-copy','--no-clobber','-T','--',source,target],
    {env:{PATH:'/usr/bin:/bin',LC_ALL:'C'},stdio:'pipe',timeout:10000});
  const after=lstatSync(target);
  check(before.dev===after.dev&&before.ino===after.ino&&!lstatSync(source,{throwIfNoEntry:false}),'stage-not-moved');
}
