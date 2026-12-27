// The P06 evidence records the code and line positions at this specific commit.
// Materialize only the inputs of its offline replay, with a private Git index.
import {execFileSync} from 'node:child_process';
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {forgePackage,stable} from './host-sources.mjs';
import {currentSource,supervisor} from './stable-sources.mjs';

export const checkpoint='c6a43b384b01aeb70729e32f30469e6e5a66db2f';
export const replayFile='scripts/p06-replay.mjs';
const receipt='Data Doc/GOAL_003_CONSOLIDADO/';
const env={HOME:'/nonexistent',PATH:'/usr/bin:/bin',LC_ALL:'C',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1',
  GIT_OPTIONAL_LOCKS:'0',GIT_NO_LAZY_FETCH:'1',GIT_NO_REPLACE_OBJECTS:'1',GIT_ALLOW_PROTOCOL:''};
const git=(cwd,...args)=>execFileSync('/usr/bin/git',['-c','core.hooksPath=/dev/null',...args],
  {cwd,env,timeout:10000,stdio:'pipe',maxBuffer:4000000});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export const checkpointScript=()=>git(supervisor,'cat-file','blob',checkpoint+':'+replayFile);

// The original script verifies the names and module registrations using the
// TypeScript AST. Subsequent insertions may shift their physical locations.
export function compareReplay(previous,current){
  const {bindings:before,...recorded}=previous,{bindings:after,...observed}=current;
  assert.deepEqual(observed,recorded);
  assert.deepEqual(Object.keys(after),Object.keys(before));
  let moved=0;
  for(const file of Object.keys(before)){
    const {current:past,...original}=before[file],{current:now,...candidate}=after[file];
    assert.deepEqual(candidate,original);
    assert.deepEqual(Object.keys(now).sort(),Object.keys(past).sort());
    for(const [symbol,line] of Object.entries(now)){
      assert.ok(Number.isSafeInteger(line)&&line>0);
      if(line!==past[symbol])moved++;
    }
  }
  return moved;
}

export function replaySnapshot(rootsByComponent=stable){
  const base=mkdtempSync(join(tmpdir(),'orbit-p06-'));
  try{
    const objects=git(supervisor,'rev-parse','--path-format=absolute','--git-path','objects').toString().trimEnd();
    assert.ok(!/[\r\n]/.test(objects)&&realpathSync(objects)===objects);
    git(base,'init','-q','--template=','-b','main');
    writeFileSync(join(base,'.git/objects/info/alternates'),objects+'\n',{flag:'wx',mode:0o600});
    git(base,'read-tree',checkpoint);
    const roots=['forge/app','workspace/app','products/rumo/app','products/gastro-oceanica/app'];
    const sources=roots.flatMap(app=>['main.ts','access/access.ts','workspaces/workspace-branding.controller.ts',
      'workspaces/workspace-branding.definition.ts','workspaces/workspace-branding.spec.ts',
      ...['workspaces','adapters','application','domain','ports'].map(dir=>dir+'/workspace-branding.ts'),
      'infrastructure/workspace-branding-store.ts'].map(file=>app+'/apps/api/src/'+file));
    const inputs=[replayFile,'Data Doc/GOAL_001_DIFF_MODULE_TARGET_EVIDENCE.json',
      'Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P06_RECONSTRUCAO.json',
      ...['P06_GRUPOS_RASTREIO.json','P06_REPRODUCAO.json','P06_VERIFICACAO.json'].map(name=>receipt+name),
      ...['diff-analysis','diff-module-targets','architecture-observation'].map(name=>receipt+'P06_FONTES/'+name+'.mjs.txt')];
    git(base,'checkout-index','--',...inputs,...sources);
    const record=readFileSync(join(base,receipt,'P06_VERIFICACAO.json'));
    assert.equal(sha(record),'5ac762083f9af8ec57304e4b0234237e9771a21ea27b25bc3062691ff09d5f0d');
    const {inputs:pins}=JSON.parse(record);
    for(const file of inputs.filter(file=>file!==receipt+'P06_VERIFICACAO.json'))
      assert.equal(sha(readFileSync(join(base,file))),pins[file],file);
    // Supply the installed compiler as a physical file only inside this view.
    const compiler=join(base,roots[0],'node_modules/typescript/lib/typescript.js');
    mkdirSync(dirname(compiler),{recursive:true,mode:0o700});
    copyFileSync(createRequire(forgePackage).resolve('typescript'),compiler);
    const run=()=>execFileSync(process.execPath,[replayFile,'--print'],{cwd:base,env:{...env,TMPDIR:base},
      stdio:'pipe',timeout:30000,maxBuffer:1000000,encoding:'utf8'});
    const historical=run();
    assert.equal(historical,readFileSync(join(base,receipt,'P06_REPRODUCAO.json'),'utf8'));

    for(const file of sources){
      const source=join(supervisor,currentSource(file,rootsByComponent));
      assert.equal(realpathSync(source),source);
      copyFileSync(source,join(base,file));
    }
    const current=run();
    const moved=compareReplay(JSON.parse(historical),JSON.parse(current));
    return {historical,current,moved};
  }finally{rmSync(base,{recursive:true,force:true});}
}
