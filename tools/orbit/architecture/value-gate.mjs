import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {lstatSync,readFileSync} from 'node:fs';
import {dependencyCycles,responsibilityLayer} from '../dependency-cycles.mjs';
import {safePath} from '../shared.mjs';
import {parser} from '../source-parser.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const core = 'packages/orbit-core/';
const forge = 'forge/app/';
const bounded = value => typeof value==='string' && value.trim().length>=8 && value.length<=1200;
const reserved = /(?:^|[/_.-])(?:olx|trello|whatsapp|gastro|rumo)(?:$|[/_.-])/i;
const specialized = /(?:^|[/_.-])(?:codex|openai|anthropic|prompts?|embeddings?|ai|llm)(?:$|[/_.-])/i;
const source = /\.[cm]?[jt]sx?$/i;

export function destination(path) {
  if(path.startsWith(core))return 'core';
  if(path.startsWith('tools/orbit/'))return 'tool';
  if(!path.startsWith(forge))return null;
  return /\/(plugins|adapters|extensions)\//.test(path)?'extension':'forge';
}

function changedResponsibility(root,file,row,products) {
  if(!source.test(file.path)||!file.sha256||row?.status!=='analyzed')return null;
  const ts=parser(root);
  const tree=ts.createSourceFile(file.path,readFileSync(safePath(root,file.path),'utf8'),ts.ScriptTarget.Latest,true);
  const changed=new Set();
  for(const symbol of row.symbols)for(const line of symbol.afterLines??[])changed.add(line);
  // Restrict literal hints to modified declarations. Never include their text in a receipt.
  for(const declaration of tree.statements){
    const line=tree.getLineAndCharacterOfPosition(declaration.getStart(tree)).line+1;
    if(row.change!=='added'&&!changed.has(line))continue;
    const pending=[declaration];
    while(pending.length){
      const node=pending.pop();
      if(ts.isIdentifier(node)||ts.isStringLiteralLike(node)){
        const hint=suggested(node.text.replace(/([a-z])([A-Z])/g,'$1-$2'),products);
        if(hint==='product'||hint==='extension')return hint;
      }
      ts.forEachChild(node,child=>{pending.push(child);});
    }
  }
  return null;
}

function suggested(name,products) {
  const normalized = '-' + name.toLowerCase().replace(/[/_.]/g,'-') + '-';
  if(products.some(id=>normalized.includes('-'+id.toLowerCase()+'-')))return 'product';
  if(reserved.test(name)||name.startsWith('products/'))return 'product';
  if(specialized.test(name)||/^packages\/orbit-(?:cards|prompts|ui)(?:\/|$)/.test(name))return 'extension';
  if(name.startsWith('workspace/'))return 'workspace';
  return null;
}

// The impact trace is a spanning tree. Retain the other edges only during inspection.
export function valueInventory() {
  const edges=[],imports=new Map();
  function onImport(from,to,specifier) {
    if(to)edges.push({from,to});
    if(!destination(from))return;
    if(!imports.has(from))imports.set(from,[]);
    imports.get(from).push({to,specifier});
  }
  return {edges,imports,onImport};
}

function importsPrivateImplementation(path,target,contract){
  const from=destination(path),to=destination(target);
  // Core may only depend on domain-neutral ports. Composition lives in the host.
  if(from==='core'&&/\/(?:plugins|adapters|extensions)\//.test(target)&&!contract)return true;
  if(from==='forge'&&to==='extension'&&!contract)return true;
  if(from==='extension'&&to==='extension'&&!contract){
    const owner=p=>p.match(/\/(?:plugins|adapters|extensions)\/([^/]+)/)?.[1];
    return owner(path)!==owner(target);
  }
  return false;
}

function inspectGraph(graph, paths, products, blockers) {
  const changed=new Set(paths);
  const cycles=dependencyCycles(graph.edges).filter(group=>group.some(path=>changed.has(path)));
  for(const members of cycles)blockers.push({code:'dependency-cycle',members});
  for(const path of paths){
    for(const {to,specifier} of graph.imports.get(path)??[]){
      const target=to??specifier;
      const contract=/(?:^|\/)(?:contracts?|ports?|public-api)(?:[./-]|$)/.test(target);
      if(importsPrivateImplementation(path,target,contract))blockers.push({code:'host-implementation-leak',path,target,suggested:'extension'});
      const layer=destination(path), hint=suggested(target,products)??suggested(specifier,products);
      if(!to && /^(?:\.|@\/|#)/.test(specifier)){
        blockers.push({code:'unresolved-dependency',path,target});
      }
      if((layer!=='tool'&&(hint==='product'||hint==='workspace'))||(layer==='core'&&
        (hint==='extension'||/^(?:forge\/|tools\/|@orbit\/(?!core(?:-source)?(?:\/|$)))/.test(target)))){
        blockers.push({code:'dependency-boundary',path,target,suggested:hint??'forge'});
      }
      if(layer==='forge'&&hint==='extension'&&!/\/(?:plugins|adapters)\/contract\b/.test(target))
        blockers.push({code:'implementation-import',path,target,suggested:'extension'});
    }
  }
  return cycles;
}

// Baseline matches only nominate a capability for review. A name is never a proof of equivalence.
function existingCandidates(root,head,added,blockers){
  const names=[...added.keys()].filter(name=>/^[a-zA-Z_$][a-zA-Z0-9_$]{2,90}$/.test(name)&&name!=='default');
  if(!names.length)return [];
  if(names.length>128){blockers.push({code:'capability-search-limit'});return [];}
  try{
    const files=execFileSync('git',['grep','--threads=1','-I','-l','-z','-w','-F','-f','-',head,'--',
      'packages/*/src/*','forge/app/apps','tools/orbit',':(exclude)**/*.spec.*',':(exclude)**/*.test.*'],{
      cwd:root,encoding:'utf8',timeout:8000,maxBuffer:1024*1024,input:names.join('\n')+'\n',
      env:Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith('GIT_'))),
      stdio:['pipe','pipe','pipe'],
    });
    return files.split('\0').filter(Boolean).map(line=>line.slice(head.length+1)).sort();
  }catch(error){
    if(error.status!==1)blockers.push({code:'capability-search-unavailable'});
    return [];
  }
}

function baselineSizes(root,head,paths) {
  const sizes=new Map();
  if(!paths.length)return sizes;
  const output=execFileSync('git',['cat-file','--batch-check=%(objectsize)'],{
    cwd:root,encoding:'utf8',input:paths.map(path=>head+':'+path+'\n').join(''),
    env:Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith('GIT_'))),
  }).trim().split('\n');
  paths.forEach((path,i)=>sizes.set(path,/^\d+$/.test(output[i])?Number(output[i]):null));
  return sizes;
}

function readDecision(root, path, report, blockers) {
  const links=report?.manifest?.requirements?.flatMap(row=>row.evidence??[])??[];
  const record=links.find(item=>item.path===path&&item.verified);
  if(!record){blockers.push({code:'reviewed-adr-required',path});return null;}
  try {
    const file=safePath(root,path),stat=lstatSync(file);
    if(!stat.isFile()||stat.size>128*1024)throw new Error();
    const bytes=readFileSync(file);
    if(hash(bytes)!==record.hash)throw new Error();
    const adr=JSON.parse(bytes);
    if(adr?.schema!=='orbit.architecture-value/1'||!Array.isArray(adr.changes))throw new Error();
    return adr;
  } catch {
    blockers.push({code:'invalid-adr',path});
    return null;
  }
}

function validateDecision(adr, facts, report, blockers) {
  // The delivery review is an attestation. A label alone never unlocks privileged work.
  const identity=report.manifest.functionalReview?.reviewer;
  const reviewer=typeof identity==='string'?identity.trim().toLowerCase():'';
  if(!report.functionalReviewCurrent||report.status!=='completed'||!reviewer||
    !bounded(adr.author)||reviewer===adr.author.trim().toLowerCase()||adr.reviewer!==reviewer)
    blockers.push({code:'independent-review-required'});
  if(adr.baseline!==facts.baseline||adr.subject!==facts.subject)blockers.push({code:'stale-value-evidence'});
  if(adr.changes.length!==facts.changes.length)blockers.push({code:'adr-scope-mismatch'});
  for(const file of facts.changes){
    const rows=adr.changes.filter(item=>item?.path===file.path);
    if(rows.length!==1){blockers.push({code:'missing-or-duplicate-assessment',path:file.path});continue;}
    const [entry]=rows;
    const reject=(code,suggestion)=>blockers.push({code,path:file.path,...(suggestion?{suggested:suggestion}:{})});
    if(file.destination==='extension'&&(!bounded(entry.port)||!bounded(entry.activation)))reject('extension-contract-required');
    if(entry.destination!==file.destination)reject('wrong-destination',entry.destination);
    const fields=['responsibility','benefit','alternatives','automation','security','risk','compatibility','release','lifecycle','resources'];
    for(const field of fields)if(!bounded(entry[field]))blockers.push({code:'missing-value-evidence',path:file.path,field});
    if(file.destination==='core'&&(!Array.isArray(entry.consumers)||new Set(entry.consumers).size<2||
      entry.consumers.some(id=>!facts.consumers.includes(id))))reject('consumers-required','extension');
    if((file.similarExports.length||facts.existingCandidates.length&&file.publicChanges.some(s=>s.change==='added'))&&!bounded(entry.contractComparison))reject('possible-duplicate-review','reuse');
    if(entry.reuse!=='distinct')reject('reuse-or-review','reuse');
    if(entry.domain!==(file.destination==='core'?'agnostic':['forge','tool'].includes(file.destination)?'engineering':'specialized'))
      reject('responsibility-mismatch',entry.domain==='product'?'product':'extension');
    if(entry.privileged!==false||/(?:^|\/)(?:auth|access|credentials|security|policy|deployment|secrets)(?:[./-]|$)/.test(file.path))reject('privileged-approval-required');

    if(file.reviewRequired&&!bounded(entry.justification))reject('semantic-proposal-required');
    const cost=entry.cost;
    if(cost?.applicable===true){
      if(!bounded(cost.method)||!['ms','bytes','KiB','operations'].includes(cost.unit)||
        ![cost.before,cost.after,cost.limit].every(n=>Number.isFinite(n)&&n>=0)||cost.after>cost.limit)
        reject('measurement-or-budget-invalid');
    }else if(cost?.applicable!==false||!bounded(cost.reason))reject('resource-evidence-required');
  }
}

// The DA owns the import traversal. Share the same placement decision with the
// delivery gate, which additionally verifies the ADR, consumers and test receipts.
export function boundaryReview(root, config, paths, structural, graph) {
  const products=config.runtimes.filter(r=>!['dev','prod'].includes(r.id)).map(r=>r.id);
  const rows=new Map((structural?.files??[]).map(row=>[row.path,row]));
  const blockers=[], proposals=[];
  for (const path of paths) {
    const row=rows.get(path), layer=destination(path);
    const file={path,sha256:row?.currentHash}, symbols=row?.symbols??[];
    const hint=suggested(file.path,products)??changedResponsibility(root,file,row,products)??symbols.filter(s=>s.change!=='removed')
      .map(s=>suggested(s.name.replace(/([a-z])([A-Z])/g,'$1-$2'),products)).find(Boolean);
    const misplaced = layer!=='tool' && (hint==='product'||(hint==='extension'&&layer!=='extension'));
    if (misplaced) blockers.push({code:'wrong-owner',path,suggested:hint});
    proposals.push({path,destination:misplaced?hint:layer});
  }
  const cycles=inspectGraph(graph,paths,products,blockers);
  return {status:blockers.length?'blocked':'review',proposals,blockers,cycles};
}

export function assessValue({root,config,candidate,impact,graph,report,checks=[],milestone}){
  const rows=impact.structural?.files??[];
  const runtimeChange=candidate.files.some(file=>['core','forge','extension'].includes(destination(file.path)));
  const includeTools=!runtimeChange&&(!report||candidate.files.some(f=>f.path==='docs/architecture/value/'+milestone+'.json'));
  const protectedFiles=candidate.files.filter(f=>destination(f.path)&&(includeTools||destination(f.path)!=='tool'));
  if(!protectedFiles.length)return {status:'outside-scope',blockers:[],changes:[]};
  const blockers=[];
  if(!/^[a-z0-9][a-z0-9-]{0,100}$/.test(milestone??''))throw new Error('Invalid value milestone');
  const path='docs/architecture/value/'+milestone+'.json';
  const subject=hash(JSON.stringify(candidate.files.filter(f=>f.path!==path)));
  const changes=[];
  if(!candidate.files.every(file=>!/[\r\n]/.test(file.path)))throw new Error('Unsafe path in architectural assessment');
  const byPath=new Map(rows.map(row=>[row.path,row]));
  const sizes=baselineSizes(root,candidate.head,protectedFiles.filter(f=>byPath.get(f.path)?.baselineHash).map(f=>f.path));
  const added=new Map();
  for(const row of rows)for(const symbol of row.symbols??[]){
    if(symbol.change!=='added'||!symbol.exported||!destination(row.path)||impact.projectedFiles.includes(row.path))continue;
    if(!added.has(symbol.name))added.set(symbol.name,[]);
    added.get(symbol.name).push(row.path);
  }
  const alternatives=existingCandidates(root,candidate.head,added,blockers);
  const boundary = runtimeChange ? impact.structural?.boundary
    : boundaryReview(root,config,protectedFiles.map(file=>file.path),impact.structural,graph);
  if (!boundary) blockers.push({code:'missing-boundary-review'});
  else blockers.push(...boundary.blockers);
  for(const file of protectedFiles){
    const row=byPath.get(file.path);
    const layer=destination(file.path);
    const symbols=row?.symbols??[];
    const block=(code,suggest)=>blockers.push({code,path:file.path,...(suggest?{suggested:suggest}:{})});
    if(!row||row.status!=='analyzed'||row.currentHash!==file.sha256||row.change==='unchanged')block('unverified-delta');
    const api=symbols.filter(s=>s.exported||s.contractSurface);
    if(api.some(s=>s.change==='removed'||s.change==='modified'&&s.signatureChanged))block('breaking-contract');
    if(row?.change==='removed'&&source.test(file.path))block('removal-needs-migration');
    const similar=api.filter(s=>s.change==='added'&&added.get(s.name)?.some(other=>other!==file.path&&
      !impact.projectedFiles.includes(other)&&!impact.projectedFiles.includes(file.path))).map(s=>s.name);

    const size=file.sha256?lstatSync(safePath(root,file.path)).size:0;
    const baselineBytes=sizes.get(file.path)??0;
    if(row?.baselineHash&&sizes.get(file.path)==null)block('missing-baseline-size');
    if(size>512*1024||symbols.length>160)block('split-or-review');
    changes.push({path:file.path,destination:layer,similarExports:similar,role:responsibilityLayer(file.path)?.layer??'review',
      baselineBytes,bytes:size,deltaBytes:size-baselineBytes,changedSymbols:symbols.length,change:row?.change,dependencies:(graph.imports.get(file.path)??[]).map(i=>i.to??i.specifier),
      publicChanges:api.map(s=>({name:s.name,change:s.change,signatureChanged:s.signatureChanged})),
      reviewRequired:row?.kind!=='code'||symbols.some(s=>s.contractChanged||s.contractRequiresReview||s.semantic?.status==='review_required')});
  }
  const cycles=boundary?.cycles??[];
  if(impact.structural?.base!==candidate.head||impact.structural?.status!=='analyzed')blockers.push({code:'incomplete-baseline'});
  const consumers=impact.runtimes.map(r=>r.id);
  const tests=Object.values(impact.testSelection).flat();
  const facts={baseline:candidate.head,subject,changes,cycles,consumers,tests,
    existingCandidates:alternatives.slice(0,32),candidateCount:alternatives.length,
    affected:impact.impactedFiles.length,review:impact.structural?.semanticReview?.reviewRequired??0};
  const adr=readDecision(root,path,report,blockers);
  if(adr)validateDecision(adr,facts,report,blockers);
  const passed=new Set(checks.filter(c=>c.status==='passed'&&c.evidenceHash).map(c=>c.id));
  if(includeTools&&!passed.has('orbit-tooling'))blockers.push({code:'tooling-tests-required'});
  if(!tests.length||(!includeTools&&!consumers.length))blockers.push({code:'affected-tests-required'});
  for(const runtime of consumers)if(!checks.some(c=>passed.has(c.id)&&c.id.startsWith(runtime+':')&&c.id.includes(':unit')))
    blockers.push({code:'affected-tests-required',runtime});
  if(!passed.has('plugin-compatibility'))blockers.push({code:'compatibility-required'});
  const status=blockers.length?'blocked':'accepted';
  return {schema:'orbit.architecture-value-result/1',...facts,status,blockers,adr:path,
    authority:'candidate-only',promotionAuthority:false};
}
