import {stat,realpath,lstat} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {runManagedProcess} from './managed-process';
import type {TechnicalCheckoutReference,TechnicalContextState} from './host-operations';

export async function contextTechnicalState(root:string,request?:TechnicalCheckoutReference):Promise<TechnicalContextState> {
  if(request)return {git:{status:'pinned',baseCommit:request.baseCommit,reference:request.reference,branch:request.branch},checkout:{mode:'isolated',sourceIdentity:request.sourceIdentity,intended:true}};
  const path=await realpath(root),info=await stat(path);
  let gitMarker=false;for(let parent=path;;parent=dirname(parent)){try{await lstat(join(parent,'.git'));gitMarker=true;break}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}if(parent===dirname(parent))break;}
  if(!gitMarker)return {git:{status:'not_applicable'},checkout:{mode:'shared',identity:{dev:info.dev,ino:info.ino}}};
  const environment={PATH:'/usr/bin:/bin',HOME:'/nonexistent',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_OPTIONAL_LOCKS:'0',GIT_NO_REPLACE_OBJECTS:'1'};
  const read=async(args:string[])=>runManagedProcess('/usr/bin/git',['-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null',...args],{cwd:path,env:environment,timeoutMs:5000,maxOutputBytes:4096});
  const branch=await read(['symbolic-ref','--quiet','HEAD']);
  if(branch.code===0&&(await read(['show-ref','--verify','--quiet',branch.stdout.trim()])).code===1)return {git:{status:'unborn',reference:branch.stdout.trim()},checkout:{mode:'shared',identity:{dev:info.dev,ino:info.ino}}};
  const head=await read(['rev-parse','--verify','HEAD^{commit}']);
  if(head.code!==0)return {git:{status:'not_verified'},checkout:{mode:'shared',identity:{dev:info.dev,ino:info.ino}}};
  return {git:{status:'observed',baseCommit:head.stdout.trim(),reference:branch.code===0?branch.stdout.trim():null},checkout:{mode:'shared',identity:{dev:info.dev,ino:info.ino}}};
}
