import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chmod,mkdir,mkdtemp,readFile,rm,stat,symlink,truncate,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {captureFileScope,validateWriteScope} from './file-scope';
import {createHash} from 'node:crypto';

test('text evidence redacts credentials and preserves hashes of original snapshots',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-text-evidence-'));
  try{
    const original='password="old value"\n';const updated='token: "new value"\nBearer abcdefghijklmnop\n';
    await writeFile(join(root,'file.txt'),original);const verify=await captureFileScope(root,['file.txt','added','removed','large','binary']);
    await writeFile(join(root,'file.txt'),updated);await writeFile(join(root,'added'),'new text');await writeFile(join(root,'large'),'x'.repeat(8193));await writeFile(join(root,'binary'),Buffer.from([255,254,1]));
    const evidence=await verify.evidence();const files=evidence.files as {path:string;content_status:string;content:{before:string|null;after:string|null;redacted:boolean};before:{sha256:string};after:{sha256:string}}[];const file=files.find(item=>item.path==='file.txt')!;
    assert.equal(file.content_status,'available');assert.equal(file.content.redacted,true);
    assert.ok(!JSON.stringify(evidence).includes('old value'));assert.ok(!JSON.stringify(evidence).includes('new value'));assert.ok(!JSON.stringify(evidence).includes('abcdefghijklmnop'));
    assert.equal(file.before.sha256,createHash('sha256').update(original).digest('hex'));assert.equal(file.after.sha256,createHash('sha256').update(updated).digest('hex'));
    assert.match(JSON.stringify(files.find(item=>item.path==='added')!.content),/\+new text/);
    assert.equal(files.find(item=>item.path==='large')!.content_status,'available');assert.equal(files.find(item=>item.path==='binary')!.content_status,'unavailable');
    const limited=await verify.evidence(1000);assert.ok(Buffer.byteLength(JSON.stringify(limited))<=1000);assert.equal(limited.truncated,true);
  }finally{await rm(root,{recursive:true,force:true})}
});

test('complete hunks cover separated changes in a large file without including the whole file',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-hunks-'));
  try{
    const lines=Array.from({length:2000},(_,i)=>`line ${i} padding padding\n`);
    await writeFile(join(root,'large'),lines.join(''));const verify=await captureFileScope(root,['large']);
    lines[10]='first change\n';lines[1900]='second change\n';await writeFile(join(root,'large'),lines.join(''));
    const evidence=await verify.evidence();const file=evidence.files[0] as {content:{patch:string}};
    assert.equal(evidence.truncated,false);assert.match(file.content.patch,/\+first change/);assert.match(file.content.patch,/\+second change/);
    assert.equal((file.content.patch.match(/@@ -/g)||[]).length,2);assert.ok(file.content.patch.length<2000);
  }finally{await rm(root,{recursive:true,force:true})}
});

test('redaction outside the hunks does not mark a complete patch as redacted',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-hunks-redaction-'));
  try{
    const sensitiveName=['ORBIT','FORGE','CODEX','SECRET'].join('_');
    const lines=[`${sensitiveName}="fixture-secret-value"\n`,...Array.from({length:20},(_,i)=>`line ${i}\n`)];
    lines[14]='literal [REDACTED] placeholder\n';
    await writeFile(join(root,'file.txt'),lines.join(''));const verify=await captureFileScope(root,['file.txt']);
    lines[15]='changed line\n';await writeFile(join(root,'file.txt'),lines.join(''));
    const evidence=await verify.evidence();const file=evidence.files[0] as {content_status:string;content:{patch:string;redacted:boolean}};
    assert.equal(evidence.truncated,false);assert.equal(file.content_status,'available');assert.equal(file.content.redacted,false);
    assert.match(file.content.patch,/\+changed line/);assert.match(file.content.patch,/literal \[REDACTED\]/);assert.doesNotMatch(file.content.patch,/fixture-secret-value/);
  }finally{await rm(root,{recursive:true,force:true})}
});

test('credentials in hunk context are redacted and marked',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-hunks-context-'));
  try{
    await writeFile(join(root,'file.txt'),'token="fixture-secret-value"\nbefore\n');const verify=await captureFileScope(root,['file.txt']);
    await writeFile(join(root,'file.txt'),'token="fixture-secret-value"\nafter\n');
    const evidence=await verify.evidence();const file=evidence.files[0] as {content:{patch:string;redacted:boolean}};
    assert.equal(evidence.truncated,false);assert.equal(file.content.redacted,true);
    assert.match(file.content.patch,/\[REDACTED\]/);assert.doesNotMatch(file.content.patch,/fixture-secret-value/);
  }finally{await rm(root,{recursive:true,force:true})}
});

test('evidence records scoped before and after hashes, removals, additions and binary metadata',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-evidence-'));
  try{
    await writeFile(join(root,'changed'),'before');await writeFile(join(root,'removed'),'old');await writeFile(join(root,'outside'),'private');
    const verify=await captureFileScope(root,['changed','removed','new']);
    await writeFile(join(root,'changed'),'after');await rm(join(root,'removed'));await writeFile(join(root,'new'),Buffer.from([0,1,2]));
    const evidence=await verify.evidence();
    const files=evidence.files as {path:string;status:string;before:{sha256:string}|null;after:{sha256:string;binary:boolean}|null}[];
    assert.deepEqual(files.map(file=>[file.path,file.status]),[['changed','modified'],['new','new'],['removed','removed']]);
    assert.equal(files[0]!.before!.sha256,createHash('sha256').update('before').digest('hex'));
    assert.equal(files[0]!.after!.sha256,createHash('sha256').update('after').digest('hex'));
    assert.equal(files[1]!.after!.binary,true);assert.equal(files[2]!.after,null);
    assert.ok(!JSON.stringify(evidence).includes('private'));assert.ok(!JSON.stringify(evidence).includes(root));
  }finally{await rm(root,{recursive:true,force:true})}
});

test('evidence explicitly truncates and never includes symbolic link targets',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-evidence-'));
  try{
    const paths=Array.from({length:55},(_,i)=>`file${i}`);const verify=await captureFileScope(root,[...paths,'link']);
    for(const path of paths)await writeFile(join(root,path),'value');
    await symlink('/outside/target',join(root,'link'));
    const limited=await verify.evidence();assert.equal(limited.truncated,true);assert.equal(limited.files.length,50);
    const tiny=await verify.evidence(512);assert.equal(tiny.truncated,true);assert.ok(Buffer.byteLength(JSON.stringify(tiny))<=512);
    const linkOnly=await captureFileScope(root,[]);assert.equal((await linkOnly.evidence()).files.length,0);
    assert.ok(!JSON.stringify(limited).includes('/outside/target'));
  }finally{await rm(root,{recursive:true,force:true})}
});

test('evidence marks a scoped path replaced by a symbolic link unavailable',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-evidence-link-'));
  try{
    await writeFile(join(root,'target'),'original');const verify=await captureFileScope(root,['target']);
    await rm(join(root,'target'));await symlink('/outside/secret',join(root,'target'));
    const evidence=await verify.evidence();
    assert.deepEqual(evidence.files,[{path:'target',status:'unavailable',before:null,after:null}]);
    assert.ok(!JSON.stringify(evidence).includes('/outside/secret'));
  }finally{await rm(root,{recursive:true,force:true})}
});

test('file scope catches shell writes, restores unauthorized code and preserves authorized work',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-scope-'));
  try{
    await mkdir(join(root,'frontend'));await mkdir(join(root,'docs'));
    await writeFile(join(root,'frontend/page.tsx'),'original layout');
    await writeFile(join(root,'docs/facts.md'),'before');
    const verify=await captureFileScope(root,['docs/facts.md']);
    await writeFile(join(root,'frontend/page.tsx'),'unexpected redesign');
    await writeFile(join(root,'frontend/invented.tsx'),'fake field UI');
    await writeFile(join(root,'docs/facts.md'),'verified facts');
    await assert.rejects(verify,/fora do escopo.*revertidas/);
    assert.equal(await readFile(join(root,'frontend/page.tsx'),'utf8'),'original layout');
    await assert.rejects(()=>stat(join(root,'frontend/invented.tsx')));
    assert.equal(await readFile(join(root,'docs/facts.md'),'utf8'),'verified facts');
  }finally{await rm(root,{recursive:true,force:true})}
});
test('scope restores deleted files with their executable permissions and ignores browser evidence',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-scope-'));
  try{
    await writeFile(join(root,'check.mjs'),'protected');await chmod(join(root,'check.mjs'),0o755);
    const verify=await captureFileScope(root,[]);
    await rm(join(root,'check.mjs'));
    await mkdir(join(root,'.orbit/validations/artifacts'),{recursive:true});
    await writeFile(join(root,'.orbit/validations/artifacts/report.json'),'real test report');
    await assert.rejects(verify,/check.mjs/);
    assert.equal((await stat(join(root,'check.mjs'))).mode&0o777,0o755);
    assert.equal(await readFile(join(root,'.orbit/validations/artifacts/report.json'),'utf8'),'real test report');
  }finally{await rm(root,{recursive:true,force:true})}
});
test('scope rejects traversal, secrets, dependencies and unsupported shapes',()=>{
  for(const scope of [['../outside'],['/etc/passwd'],['.env'],['node_modules/change.js'],['.git/config'],null])assert.throws(()=>validateWriteScope(scope),/Escopo de escrita inválido/);
  assert.deepEqual(validateWriteScope(['docs/result.md','docs/result.md']),['docs/result.md']);
});

test('scope rejects directory targets and restores replaced parent links without touching another project',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-scope-links-')),outside=await mkdtemp(join(tmpdir(),'orbit-other-project-'));
  try{
    await mkdir(join(root,'frontend'));await writeFile(join(root,'frontend/page.tsx'),'original layout');
    await writeFile(join(outside,'page.tsx'),'another project');
    await assert.rejects(()=>captureFileScope(root,['frontend']),/Escopo de escrita inválido/);
    const verify=await captureFileScope(root,[]);
    await rm(join(root,'frontend'),{recursive:true});await symlink(outside,join(root,'frontend'),'dir');
    await assert.rejects(()=>captureFileScope(root,['frontend/page.tsx']),/Escopo de escrita inválido/);
    await assert.rejects(verify,/fora do escopo.*revertidas/);
    assert.equal(await readFile(join(outside,'page.tsx'),'utf8'),'another project');
    assert.equal(await readFile(join(root,'frontend/page.tsx'),'utf8'),'original layout');
  }finally{await rm(root,{recursive:true,force:true});await rm(outside,{recursive:true,force:true})}
});

test('monorepo scope skips designated operational data and every Next build while protecting source data and YAML',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-scope-monorepo-'));
  try{
    const operational=[
      '.orbit/cache/checks/cache.json','.orbit/local/deliveries/result.json','.orbit/sessions/run.json',
      'forge/app/.orbit/cache/compiler.json','workspace/app/.orbit/local/metrics.json','products/safdoulas/app/.orbit/sessions/run.json',
      'products/suinda/app/.orbit/validations/artifacts/evidence.json','products/new-course/app/.orbit/cache/index.json',
      'forge/data/large.bin','workspace/data/large.bin','products/safdoulas/data/large.bin','products/suinda/data/large.bin',
      'products/new-course/data/large.bin','workspace/app/data/environment-management/large.bin','workspace/app/backups/large.bin','workspace/app/data/environment-management/snapshots/large.bin',
      'forge/app/apps/web/.next-native-dev/large.bin','products/new-course/app/apps/web/.next-custom/large.bin',
    ];
    for(const path of operational){await mkdir(join(root,path,'..'),{recursive:true});await writeFile(join(root,path),'operational');if(path.endsWith('large.bin'))await truncate(join(root,path),110*1024*1024)}
    const protectedFiles=['src/data/record.ts','forge/app/src/data/record.ts','workspace/app/apps/api/src/data/config.ts','.orbit/orbit.yaml','.orbit/rules/coding.md','products/suinda/app/.orbit/orbit.yaml'];
    for(const path of protectedFiles){await mkdir(join(root,path,'..'),{recursive:true});await writeFile(join(root,path),'protected source')}
    const verify=await captureFileScope(root,[]);
    for(const path of operational.filter(path=>!path.endsWith('large.bin')))await writeFile(join(root,path),'new runtime state');
    assert.deepEqual(await verify(),[]);
    for(const path of protectedFiles)await writeFile(join(root,path),'unauthorized code');
    await assert.rejects(verify,/fora do escopo.*revertidas/);
    for(const path of protectedFiles)assert.equal(await readFile(join(root,path),'utf8'),'protected source');
    assert.equal(await readFile(join(root,'.orbit/local/deliveries/result.json'),'utf8'),'new runtime state');
  }finally{await rm(root,{recursive:true,force:true})}
});

test('large prompt question browser caches are excluded while neighboring evidence remains protected',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-scope-browser-cache-'));
  try{
    for(const prefix of ['', 'forge/app/', 'products/rumo/app/']){
      const base=prefix+'.orbit/validations/prompt-questions/';
      await mkdir(join(root,base,'browser-cache/nested'),{recursive:true});
      await writeFile(join(root,base,'browser-cache/nested/large.bin'),'');
      await truncate(join(root,base,'browser-cache/nested/large.bin'),101*1024*1024);
      await writeFile(join(root,base,'evidence.json'),'original');
      await writeFile(join(root,base,'browser-cache-neighbor.json'),'original');
      assert.throws(()=>validateWriteScope([base+'browser-cache/nested/large.bin']),/Escopo de escrita inválido/);
    }
    const verify=await captureFileScope(root,[]);
    await writeFile(join(root,'.orbit/validations/prompt-questions/browser-cache/nested/large.bin'),'cache changed');
    await writeFile(join(root,'forge/app/.orbit/validations/prompt-questions/evidence.json'),'changed');
    await writeFile(join(root,'products/rumo/app/.orbit/validations/prompt-questions/browser-cache-neighbor.json'),'changed');
    await assert.rejects(verify,/fora do escopo.*revertidas/);
    assert.equal(await readFile(join(root,'forge/app/.orbit/validations/prompt-questions/evidence.json'),'utf8'),'original');
    assert.equal(await readFile(join(root,'products/rumo/app/.orbit/validations/prompt-questions/browser-cache-neighbor.json'),'utf8'),'original');
    assert.equal(await readFile(join(root,'.orbit/validations/prompt-questions/browser-cache/nested/large.bin'),'utf8'),'cache changed');
  }finally{await rm(root,{recursive:true,force:true})}
});

test('operational namespaces cannot expand write scope and unrelated data source paths stay available',()=>{
  for(const path of [
    '.orbit/cache/checks/evidence.json','.orbit/local/context.md','.orbit/sessions/session.json',
    'forge/app/.orbit/cache/index.json','products/suinda/app/.orbit/local/metrics.json','products/new-course/app/.orbit/sessions/session.json',
    'forge/data/config.ts','products/new-course/data/config.ts','workspace/app/data/environment-management/config.ts','workspace/app/backups/copy.ts','workspace/app/data/environment-management/snapshots/tree.ts',
    'apps/web/.next-native-dev/server.js',
  ])assert.throws(()=>validateWriteScope([path]),/Escopo de escrita inválido/);
  assert.deepEqual(validateWriteScope(['src/data/record.ts','.orbit/orbit.yaml','.orbit/rules/coding.md','forge/app/.orbit/orbit.yaml']),['src/data/record.ts','.orbit/orbit.yaml','.orbit/rules/coding.md','forge/app/.orbit/orbit.yaml']);
});

test('operational links are never followed while source replacement still restores another project safely',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-scope-operational-links-')),outside=await mkdtemp(join(tmpdir(),'orbit-scope-external-'));
  try{
    await mkdir(join(root,'.orbit'),{recursive:true});await mkdir(join(root,'products/new-course/app/.orbit'),{recursive:true});await mkdir(join(root,'dev'),{recursive:true});await mkdir(join(root,'forge'),{recursive:true});
    await writeFile(join(outside,'secret.ts'),'another project');
    await symlink(outside,join(root,'.orbit/cache'),'dir');await symlink(outside,join(root,'products/new-course/app/.orbit/local'),'dir');await symlink(outside,join(root,'forge/data'),'dir');
    await mkdir(join(root,'src/data'),{recursive:true});await writeFile(join(root,'src/data/secret.ts'),'protected code');
    const verify=await captureFileScope(root,[]);
    await rm(join(root,'src/data'),{recursive:true});await symlink(outside,join(root,'src/data'),'dir');
    await assert.rejects(verify,/fora do escopo.*revertidas/);
    assert.equal(await readFile(join(outside,'secret.ts'),'utf8'),'another project');
    assert.equal(await readFile(join(root,'src/data/secret.ts'),'utf8'),'protected code');
  }finally{await rm(root,{recursive:true,force:true});await rm(outside,{recursive:true,force:true})}
});
