import {canonical,digest,hashText,validateEnvelope} from './ucs-contract.mjs';
import {impactDigest,impactReviewReasons} from './impact-evidence.mjs';

export const sources=Object.freeze({
  contract:'git',code:'git',release:'git',configuration:'git',diff:'git',
  card:'ucs',execution:'checkpoint',test:'ucs',decision:'ucs',agent:'ucs',model:'ucs',domain:'database',
  performance:'epr',policy:'ocl',atlas:'derived',page:'derived'
});
export const requireFact=(valid,reason='invalid-knowledge')=>{if(!valid)throw Error(reason);};
export const hash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export const key=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9_-]{0,62}$/.test(value);
const gitId=value=>typeof value==='string'&&/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(value);
const same=(a,b)=>canonical(a)===canonical(b);
const fields=['identifier','number','boolean','hash','version'];
function checked(type,value){
  if(type==='boolean')return typeof value==='boolean';
  if(type==='number')return Number.isSafeInteger(value);
  if(type==='identifier')return typeof value==='string'&&/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(value);
  if(type==='version')return typeof value==='string'&&/^[0-9]+(?:\.[0-9]+){0,3}$/.test(value);
  return type==='hash'&&hash(value);
}
export function registryRules(input){
  requireFact(Array.isArray(input)&&input.length&&input.length<=1024,'invalid-knowledge-catalog');
  const definitions=new Map();
  const reverse=new Map();
  for(const item of structuredClone(input)){
    const {id,kind,select,depends=[],partition='private',semantic=false,paths=[]}=item;
    requireFact(key(id)&&Object.hasOwn(sources,kind)&&!definitions.has(id)&&
      ['private','platform'].includes(partition)&&typeof semantic==='boolean'&&
      (partition==='private'||['contract','code'].includes(kind))&&
      Array.isArray(depends)&&depends.length<=24&&new Set(depends).size===depends.length&&
      Array.isArray(paths)&&paths.length<=24&&paths.every(path=>typeof path==='string'&&path.length<=300&&
        /^[a-zA-Z0-9_./-]+$/.test(path)&&!path.startsWith('/')&&!path.split('/').some(p=>['','..','.'].includes(p)))&&
      select&&Object.getPrototypeOf(select)===Object.prototype&&Object.keys(select).length>0&&
      Object.keys(select).length<=16&&Object.entries(select).every(([name,type])=>key(name)&&fields.includes(type))&&
      key(item.contract)&&Number.isSafeInteger(item.schema)&&item.schema>=1,'invalid-rule');
    definitions.set(id,{id,kind,select,depends:[...depends].sort(),partition,semantic,paths:[...paths].sort(),
      schema:item.schema,contract:item.contract});
    for(const parent of depends){
      if(!reverse.has(parent))reverse.set(parent,new Set());
      reverse.get(parent).add(id);
    }
  }
  const order=[],visiting=new Set(),seen=new Set();
  function visit(id){
    if(seen.has(id))return;
    const rule=definitions.get(id);
    requireFact(rule&&!visiting.has(id),'invalid-knowledge-graph');
    visiting.add(id);
    for(const parent of rule.depends){
      visit(parent);
      requireFact(rule.partition!=='platform'||definitions.get(parent).partition==='platform','private-parent');
    }
    visiting.delete(id);seen.add(id);order.push(id);
  }
  [...definitions.keys()].sort().forEach(visit);
  return {definitions,reverse,order};
}

// Only the trusted adapter can resolve a source. Classifications and field
// names are fixed by a scoped contract, not inferred from prose or event text.
export function capture(rule,source,scope){
  const authority=sources[rule.kind];
  requireFact(source&&source.kind===rule.kind&&source.id===rule.id&&source.authority===authority&&
    source.contract===rule.contract&&source.schema===rule.schema&&source.partition===rule.partition&&
    source.approved===true&&source.classification==='approved-facts'&&
    (rule.partition==='platform'?source.scope?.runtimeId==='shared'&&source.scope?.projectId==='platform'&&
      source.scope?.workspaceId===null&&Object.keys(source.scope).length===3:same(source.scope,scope)),
    'untrusted-origin');
  requireFact(hash(source.evidence)&&hash(source.projection)&&Number.isInteger(source.version)&&source.version>=1&&
    source.version<=2147483647&&Array.isArray(source.pins??[])&&(source.pins??[]).length<=24,'invalid-proof');
  if(authority==='git')requireFact(gitId(source.commit)&&rule.paths.length>0,'unpinned-git');
  if(authority==='database')requireFact(source.active===true&&rule.partition==='private','inactive-domain');
  const facts=source.facts;
  requireFact(facts&&same(Object.keys(facts).sort(),Object.keys(rule.select).sort())&&
    Object.entries(facts).every(([name,value])=>checked(rule.select[name],value))&&
    source.projection===digest(facts),'invalid-fields');
  const pins=source.pins??[];
  for(const pin of pins)requireFact(typeof pin.id==='string'&&hash(pin.hash)&&Number.isInteger(pin.version)&&pin.version>0&&
    same(Object.keys(pin).sort(),['hash','id','version']),'invalid-evidence-pin');
  return {authority,evidence:source.evidence,projection:source.projection,commit:source.commit??null,
    version:source.version,pins:structuredClone(pins),facts:JSON.parse(canonical(facts))};
}

export function cardCause({job,epr,checkpoint,evr,scope,verify}){
  const item=validateEnvelope(evr);
  const data=item.payload;
  const result=epr.read(job.executionId);
  const {run,quality}=result;
  const key=checkpoint.identity;
  requireFact(item.type==='cards.evr'&&item.approval==='approved'&&same(item.scope,scope)&&
    data.executionId===job.executionId&&data.card.id===job.taskId&&data.card.version===job.revision&&
    data.status==='completed'&&data.changed&&data.diffComplete&&run.cardEvidence===item.hash&&
    run.work.card===job.taskId&&run.work.revision===job.revision&&run.work.execution===job.executionId&&
    run.work.acl===job.acl&&key.executionId===job.executionId&&key.cardId===job.taskId&&key.revision===job.revision&&
    key.baseline===data.baseline&&data.attempt===checkpoint.attempt&&data.contextHash===job.contextHash&&
    checkpoint.scope.projectId===scope.projectId&&checkpoint.scope.runtimeId===scope.runtimeId&&
    checkpoint.scope.workspaceId===scope.workspaceId&&run.scope===digest(checkpoint.scope)&&
    Object.keys(checkpoint.effects).length>0&&Object.values(checkpoint.effects).every(effect=>effect.status==='confirmed')&&quality.verified===true&&
    run.status==='validated'&&run.work.criteria===job.criteriaHash&&
    verify({item,job,checkpoint,receipt:result.receipt,revision:result.revision})===true,'unverified-card');
  return {id:item.id,version:item.version,hash:item.hash,baseline:data.baseline,tree:data.tree,
    card:data.card,checkpoint:digest(checkpoint),executionId:job.executionId,quality:result.revision};
}

export function structuralDelta(report,expected){
  requireFact(report&&impactDigest(report)===expected&&impactReviewReasons(report).length===0&&
    report.conservative===false&&Array.isArray(report.unknownFiles)&&!report.unknownFiles.length&&
    Array.isArray(report.files)&&Array.isArray(report.impactedFiles)&&[...report.files,...report.impactedFiles].every(
      path=>typeof path==='string'&&path.length<=320&&!path.startsWith('/')&&!path.split('/').some(piece=>['..','.',''].includes(piece))),
    'incomplete-impact');
  return [...new Set([...report.files,...report.impactedFiles])].sort();
}

// Pinned revision only. The caller resolves a repository from its own Git
// catalog, with no remote, arbitrary ref or checkout path from event data.
export function reviewedContract({git,commit,path,expected,approved,pick}){
  requireFact(gitId(commit)&&typeof path==='string'&&/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/.test(path)&&
    !path.startsWith('-')&&!path.split('/').some(part=>['..','.','.git'].includes(part))&&hash(expected)&&
    approved({commit,path,expected})===true,'invalid-contract-authority');
  const spec=commit+':'+path;
  requireFact(git('rev-parse','--verify',commit+'^{commit}')===commit&&git('cat-file','-t',spec)==='blob'&&
    Number(git('cat-file','-s',spec))<=65536,'unavailable-contract');
  const body=git('show',spec);
  requireFact(hashText(body)===expected,'changed-contract');
  const fields=pick(JSON.parse(body));
  return {facts:fields,commit,evidence:digest({commit,path,expected}),projection:digest(fields)};
}

export function impactedSubjects(catalog,report,expected){
  const {definitions,order}=registryRules(catalog);
  const paths=new Set(structuralDelta(report,expected));
  return order.filter(id=>definitions.get(id).paths.some(path=>paths.has(path)));
}
