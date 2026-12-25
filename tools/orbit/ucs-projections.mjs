import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {existsSync,lstatSync,readFileSync,writeFileSync,mkdirSync,renameSync,realpathSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {canonical,digest,hashText} from './ucs-contract.mjs';
import {openKnowledgeBank,syncKnowledgeBank,knowledgeBankDocuments} from './knowledge-bank.mjs';

export class ProjectionConflict extends Error {
  constructor(){super('Projection requires independent reconciliation');}
}

// The host supplies a private local bare repository and a dedicated cache.
// No credentials, branch, hooks, network or Git command comes from the producer.
export function localProjections(repository,cacheRoot) {
  const repo=realpathSync(repository), root=realpathSync(cacheRoot);
  const options={cwd:repo,timeout:5000,encoding:'utf8',maxBuffer:160000,
    env:{PATH:process.env.PATH,HOME:repo,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',
      GIT_NO_REPLACE_OBJECTS:'1',GIT_ALLOW_PROTOCOL:'',GIT_TERMINAL_PROMPT:'0',LC_ALL:'C'}};
  const execute=(args,input,extra={})=>{
    const result=spawnSync('git',['-c','core.hooksPath=/dev/null','-c','commit.gpgSign=false',...args],
      {...options,input,env:{...options.env,...extra}});
    if(result.status!==0)throw new Error('Local Git unavailable');
    return result.stdout.trim();
  };
  if(execute(['rev-parse','--is-bare-repository'])!=='true')throw new Error('Private bare repository required');

  function git(event,repair) {
    const {stream,revision,body}=event;
    const ref='refs/tags/orbit-ucs/'+stream+'/'+revision;
    const raw=canonical(body);
    const present=spawnSync('git',['show-ref','--verify','--quiet',ref],options);
    if(present.status===0){
      const commit=execute(['rev-parse','--verify',ref]);
      if(execute(['cat-file','-t',commit])!=='commit'||execute(['show',commit+':envelope.json'])!==raw ||
          execute(['log','-1','--format=%s',commit])!=='UCS '+body.hash ||
          event.git_commit && event.git_commit!==commit)throw new ProjectionConflict();
      return {commit,ref};
    }
    if(present.status!==1)throw new Error('Git read failed');
    if(!repair)return null;
    const object=execute(['hash-object','-w','--stdin'],raw);
    const tree=execute(['mktree'],'100644 blob '+object+'\tenvelope.json\n');
    const env={};
    for(const role of ['AUTHOR','COMMITTER']){
      env['GIT_'+role+'_NAME']='Orbit UCS';
      env['GIT_'+role+'_EMAIL']='ucs@orbit.invalid';
      env['GIT_'+role+'_DATE']=new Date(body.observedAt).toISOString();
    }
    const commit=execute(['commit-tree',tree,'-m','UCS '+body.hash],undefined,env);
    if(event.git_commit && event.git_commit!==commit)throw new ProjectionConflict();
    // Atomic create-only. A concurrent writer or a lost acknowledgement is
    // resolved by reading the ref on the next attempt. No force update.
    execute(['update-ref','--no-deref',ref,commit,'0'.repeat(commit.length)]);
    return git(event,false);
  }

  function index(event,commit,repair) {
    const {body}=event;
    const directory=join(root,body.hash);
    if(!existsSync(directory)){
      if(!repair)return null;
      mkdirSync(directory,{mode:0o700});
    }
    if(!lstatSync(directory).isDirectory())throw new ProjectionConflict();
    const source=join(directory,'index.json'), cache=join(directory,'bank.sqlite');
    const text=canonical({id:body.id,version:body.version,type:body.type,origin:body.origin,payload:body.payload});
    const path='ucs/'+body.hash+'.json', runtime=body.scope.runtimeId;
    const index={indexedAt:body.observedAt,documents:[{runtime,path,hash:body.hash,chunks:[{path,start:1,end:1,text}]}]};
    const signature=digest({scope:body.scope,commit,hash:body.hash});
    const encoded=canonical(index);
    function current(){
      if(!existsSync(source) || !lstatSync(source).isFile() || readFileSync(source,'utf8')!==encoded)return false;
      const bank=openKnowledgeBank(cache,source,signature);
      if(!bank)return false;
      try{
        const docs=knowledgeBankDocuments(bank,runtime,false);
        return docs.length===1 && docs[0].hash===body.hash && docs[0].path===path &&
          docs[0].chunkCount===1 && bank.text(hashText(text))===text;
      }finally{bank.close();}
    }
    if(!current()){
      if(!repair)return null;
      const tmp=source+'.'+randomUUID();
      writeFileSync(tmp,encoded,{mode:0o600,flag:'wx'});
      renameSync(tmp,source);
      syncKnowledgeBank(cache,source,index,signature);
      if(!current())throw new Error('Unconfirmed knowledge index');
    }
    return hashText(encoded);
  }

  function view(destination,event,commit,indexHash,repair){
    const {body}=event;
    const base={schemaVersion:body.schemaVersion,type:body.type,stream:event.stream,revision:event.revision,
      digest:body.hash,commit,indexHash};
    const value=destination==='atlas'?{...base,edges:body.dependencies}:{...base,observedAt:body.observedAt};
    const file=join(root,body.hash,destination+'.json');
    const content=canonical(value);
    if(!existsSync(file)||!lstatSync(file).isFile()||readFileSync(file,'utf8')!==content){
      if(!repair)return null;
      const tmp=file+'.'+randomUUID();
      writeFileSync(tmp,content,{mode:0o600,flag:'wx'});
      renameSync(tmp,file);
    }
    return hashText(content);
  }
  return {git,index,view};
}
