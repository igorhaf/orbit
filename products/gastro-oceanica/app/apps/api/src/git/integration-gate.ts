import {randomUUID} from 'node:crypto';
import {realpath} from 'node:fs/promises';
import {isAbsolute,join,relative,sep} from 'node:path';
import {Db} from '../db';
import {findOrbitWorkspace} from '../execution/workspace-root';
import {runManagedProcess} from '../execution/managed-process';
import {withWorkspaceWriteLease} from '../execution/workspace-coordinator';

type GitCommand=(args:string[])=>Promise<string>;
type Identity={repositoryId:string;projectId:string;userId:string;cardId?:string|null;runId?:string|null;projectRoot:string;directory:string;executor?:string};
type Proof={id:string;base:string;tree:string;scope:'candidate'|'promotion';promotionReady:boolean};
type Range={base:string;head:string};
const sha=/^[a-f0-9]{40}$|^[a-f0-9]{64}$/;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const validSha=(value:unknown):value is string=>typeof value==='string'&&sha.test(value);
const inside=(root:string,path:string)=>{const rel=relative(root,path);return rel!=='..'&&!rel.startsWith('..'+sep)&&!isAbsolute(rel)};
export function remoteRevision(output:string,branch:string){
  const entries=output.trim().split('\n');
  const ref=`refs/heads/${branch}`;
  const matches=entries.map(entry=>entry.split('\t')).filter(parts=>parts[1]===ref&&validSha(parts[0]));
  if(matches.length!==1)throw new GitIntegrationBlocked(['remote-branch-base-unavailable']);
  return matches[0][0];
}

export class GitIntegrationBlocked extends Error {
  constructor(readonly reasons:string[]){super(`Integration Gate bloqueou a operação: ${reasons.join(', ')}.`);this.name='GitIntegrationBlocked'}
}

export function indexApproval(value:unknown,requirePromotion=false):Proof {
  const receipt=value as {operation?:string;index?:boolean;decision?:string;ok?:boolean;id?:string;scope?:string;stagedTree?:string;promotionReady?:boolean;candidate?:{head?:string};blockers?:{code?:string}[]}|null;
  const reasons=Array.isArray(receipt?.blockers)?[...new Set(receipt.blockers.map(item=>item.code).filter((code):code is string=>typeof code==='string'&&/^[a-z0-9-]{1,100}$/.test(code)))]:[];
  if(receipt?.operation!=='integration-gate'||receipt.index!==true||receipt.decision!=='approved'||receipt.ok!==true||
    !receipt.id||!uuid.test(receipt.id)||!validSha(receipt.candidate?.head)||!validSha(receipt.stagedTree)||
    !['candidate','promotion'].includes(receipt.scope||'')||reasons.length)
    throw new GitIntegrationBlocked(reasons.length?reasons:['evidence-not-approved']);
  if(requirePromotion&&(receipt.scope!=='promotion'||receipt.promotionReady!==true))throw new GitIntegrationBlocked(['promotion-evidence-required']);
  return {id:receipt.id,base:receipt.candidate!.head!,tree:receipt.stagedTree,scope:receipt.scope as Proof['scope'],promotionReady:receipt.promotionReady===true};
}

/** Host adapter for the Orbit engineering checkout. Other Git repositories retain their own policies. */
export class ManagedGitIntegration {
  private constructor(private db:Db,private identity:Identity,private git:GitCommand,private root:string){}

  static async open(db:Db,identity:Identity,git:GitCommand):Promise<ManagedGitIntegration|null>{
    const root=await findOrbitWorkspace(process.cwd());
    if(!root)return null;
    let project:string;
    try{project=await realpath(identity.projectRoot)}catch{
      if(!inside(root,identity.projectRoot))return null;
      throw new GitIntegrationBlocked(['project-path-unavailable']);
    }
    if(!inside(root,project))return null;
    return new ManagedGitIntegration(db,identity,git,root);
  }

  private async audit(event:string,operation:string,status:'approved'|'blocked',details:Record<string,unknown>={}){
    const {repositoryId,projectId,userId,cardId,runId}=this.identity;
    await this.db.query('INSERT INTO delivery_audit(run_id,actor_id,event,details) VALUES($1,$2,$3,$4::jsonb)',[
      runId&&uuid.test(runId)?runId:null,userId,event,JSON.stringify({repositoryId,projectId,cardId:cardId??null,operation,status,...details}),
    ]);
  }

  private async block(operation:string,reasons:string[]):Promise<never>{
    await this.audit('integration.gate',operation,'blocked',{reasons});
    throw new GitIntegrationBlocked(reasons);
  }

  private async coordinated<T>(operation:string,callback:()=>Promise<T>):Promise<T>{
    if(this.identity.executor&&this.identity.executor!=='local')return this.block(operation,['remote-integration-evidence-unavailable']);
    if(await realpath(this.identity.directory)!==this.root)return this.block(operation,['repository-root-mismatch']);
    const request={queue:'git-integration',runId:randomUUID(),cardId:this.identity.cardId??null,projectId:this.identity.projectId,
      projectRoot:this.root,workingDirectory:this.root,signal:AbortSignal.timeout(180_000)};
    return withWorkspaceWriteLease(this.db,request,async()=>{
      if((await this.git(['rev-parse','--show-toplevel'])).trim()!==this.root)return this.block(operation,['repository-root-mismatch']);
      return callback();
    });
  }

  prepare<T>(operation:string,callback:()=>Promise<T>){return this.coordinated(operation,callback)}

  async commit<T>(mutation:()=>Promise<T>,milestone?:unknown,requirePromotion=false,expectedPaths?:string[]):Promise<{value:T;revision:string}>{
    return this.coordinated('commit',async()=>{
      const currentPaths=async()=>(await this.git(['diff','--cached','--name-only','--no-renames','-z'])).split('\0').filter(Boolean).sort();
      const paths=await currentPaths();
      if(expectedPaths&&JSON.stringify(paths)!==JSON.stringify([...expectedPaths].sort()))return this.block('commit',['staged-candidate-mismatch']);
      const args=[join(this.root,'tools/orbit/cli.mjs'),'integration','authorize-index'];
      if(requirePromotion)args.push('--require-promotion');
      if(milestone!==undefined){
        if(typeof milestone!=='string'||!/^[a-z0-9][a-z0-9-]{0,100}$/.test(milestone))return this.block('commit',['invalid-milestone']);
        args.push('--milestone',milestone);
      }
      let proof:Proof;
      try{
        const result=await runManagedProcess(process.execPath,args,{cwd:this.root,timeoutMs:120_000,maxOutputBytes:2*1024*1024});
        proof=indexApproval(JSON.parse(result.stdout),requirePromotion);
        if(result.code!==0)throw new GitIntegrationBlocked(['gate-execution-failed']);
      }catch(error){
        return this.block('commit',error instanceof GitIntegrationBlocked?error.reasons:['gate-execution-failed']);
      }
      const head=(await this.git(['rev-parse','HEAD'])).trim(),tree=(await this.git(['write-tree'])).trim();
      if(head!==proof.base||tree!==proof.tree||JSON.stringify(await currentPaths())!==JSON.stringify(paths))return this.block('commit',['candidate-changed']);
      await this.audit('integration.gate','commit','approved',{decisionId:proof.id,base:proof.base,tree:proof.tree,scope:proof.scope,promotionReady:proof.promotionReady});
      const value=await mutation();
      const revision=(await this.git(['rev-parse','HEAD'])).trim();
      const commitTree=(await this.git(['show','-s','--format=%T',revision])).trim();
      const parents=(await this.git(['show','-s','--format=%P',revision])).trim();
      if(!validSha(revision)||commitTree!==proof.tree||parents!==proof.base)
        return this.block('commit',['committed-tree-differs-from-approved-index']);
      await this.audit('integration.commit','commit','approved',{decisionId:proof.id,base:proof.base,tree:proof.tree,commitSha:revision,scope:proof.scope,promotionReady:proof.promotionReady});
      return {value,revision};
    });
  }

  private async approvedCommits(revisions:string[]){
    if(!revisions.length)return new Map<string,{commitSha:string;scope:string;promotionReady:boolean}>();
    const records=await this.db.query<{commitSha:string;scope:string;promotionReady:boolean}>(`
      SELECT details->>'commitSha' AS "commitSha",details->>'scope' AS scope,
        COALESCE(details->>'promotionReady','false')='true' AS "promotionReady"
      FROM delivery_audit WHERE event='integration.commit' AND details->>'status'='approved'
        AND details->>'repositoryId'=$1 AND details->>'projectId'=$2 AND details->>'commitSha'=ANY($3::text[])
      ORDER BY id`,[this.identity.repositoryId,this.identity.projectId,revisions]);
    return new Map(records.map(record=>[record.commitSha,record]));
  }

  /** A normal push, pull or fast-forward merge can only publish previously certified commit objects. */
  async advance<T>(operation:string,resolveRange:()=>Promise<Range>,mutation:(range:Range)=>Promise<T>,requirePromotion=false):Promise<T>{
    return this.coordinated(operation,async()=>{
      let range:Range;
      try{range=await resolveRange()}catch{return this.block(operation,['revision-unavailable'])}
      if(!validSha(range.base)||!validSha(range.head))return this.block(operation,['revision-unavailable']);
      try{await this.git(['merge-base','--is-ancestor',range.base,range.head])}catch{return this.block(operation,['non-fast-forward-requires-reviewed-candidate'])}
      const output=(await this.git(['rev-list',`${range.base}..${range.head}`])).trim();
      const revisions=output?output.split('\n'):[];
      if(revisions.length>5000||revisions.some(revision=>!validSha(revision)))return this.block(operation,['revision-range-unverified']);
      const proofs=await this.approvedCommits([...new Set([...revisions,...(requirePromotion?[range.head]:[])])]);
      if(revisions.some(revision=>!proofs.has(revision)))return this.block(operation,['outgoing-revision-unapproved']);
      if(requirePromotion&&(proofs.get(range.head)?.scope!=='promotion'||proofs.get(range.head)?.promotionReady!==true))
        return this.block(operation,['promotion-evidence-required']);
      await this.audit('integration.gate',operation,'approved',{base:range.base,head:range.head,revisionCount:revisions.length,scope:requirePromotion?'promotion':'candidate'});
      return mutation(range);
    });
  }
}
