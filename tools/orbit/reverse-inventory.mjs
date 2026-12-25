import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, lstatSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { loadWorkspaceConfig } from './workspace-config.mjs';
import { safePath } from './shared.mjs';
import { productContractFile } from './product-contracts.mjs';
import { preflight, projectState } from './preflight.mjs';
import { registry as architecture } from './architecture/registry.mjs';
import { reviewedSharedKnowledge, readRecordHistory } from './knowledge-reconciliation.mjs';
import { validateTargets } from './topology.mjs';
import { inspectCandidates, readObservations, operationalFacts } from './inventory-observations.mjs';

const root = resolve(import.meta.dirname,'../..');
const schema = 'orbit.reverse-inventory/2';
const sha = value => createHash('sha256').update(value).digest('hex');
const digest = obj => sha(JSON.stringify(obj));
const read = file => JSON.parse(readFileSync(file,'utf8'));
const source = path => safePath(root,path);
const fileHash = path => fileHashIfRegular(path);
const git = (...args) => execFileSync('git',['--no-optional-locks','-C',root,...args],{
  encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:16*1024*1024,timeout:20000,
}).trimEnd();
const backup = 'Data Doc/Backup de Documentos/GOAL_003';
const registryPath = 'workspace/app/apps/api/config/environment-catalog.json';
const projectionPath = 'workspace/app/apps/web/public/architecture-registry.json';
const psrPath = 'Data Doc/GOAL_001_PROJECT_STATE_OBSERVED.json';

export function compareInputs(current, prior = {}) {
  const delta = {};
  for (const [key,value] of Object.entries(current))
    delta[key] = !Object.hasOwn(prior,key) ? 'added' : prior[key] === value ? 'reused' : 'changed';
  for (const key of Object.keys(prior)) if (!Object.hasOwn(current,key)) delta[key] = 'removed';
  return delta;
}

// G02 is evidence of an approved local plan. It is not a mutable environment registry.
function historicalInputs(inputs) {
  const hashes = read(source(backup+'/SHA256.json'));
  const reused = {};
  function receipt(name) {
    const key = 'V4/recibos/'+name+'.json';
    const path = backup+'/'+key;
    const actual = fileHash(path);
    if (!actual || hashes[key] !== actual) throw new Error('Recibo histórico divergente: '+name);
    inputs[path] = actual;
    reused[name] = { path, sha256:actual };
    return read(source(path));
  }
  const g02 = receipt('G02_EVIDENCE');
  const prior = receipt('G03_EVIDENCE');
  const mapping = receipt('P15_EVIDENCE').diagramMapping;
  for (const id of ['G01','P04','P05']) receipt(id+'_EVIDENCE');
  const p07 = 'Data Doc/GOAL_003_CONSOLIDADO/P07_EVIDENCE.json';
  inputs[p07] = fileHash(p07);
  reused.P07_EVIDENCE = { path:p07, sha256:inputs[p07] };
  if (g02.topology.schema !== 'orbit.topology/1' || g02.mode !== 'local' || g02.topology.registry !== registryPath)
    throw new Error('Contrato G02 incompatível.');
  validateTargets(g02.topology.targets);
  return { g02, mapping, reused, prior:prior.inventory, sourceHashes:prior.sourceHashes };
}

// The prior file is a local optimization only. Operational facts, refs and plans are
// always read again. Version 1 can supply the delta but never the AST/PSR cache.
export function priorInventory(file, previousHash) {
  if (!file) return null;
  if (!lstatSync(file).isFile() || lstatSync(file).size > 16*1024*1024) throw new Error('Inventário anterior inválido.');
  const raw = readFileSync(file);
  if (previousHash && sha(raw) !== previousHash) throw new Error('Inventário anterior divergente.');
  const value = JSON.parse(raw);
  const old = value.inventory ?? value;
  if (old?.schema === 'orbit.reverse-inventory/1') return {inputs:old.inputs};
  if (old?.schema !== schema || fingerprint(old) !== old.fingerprint || !Array.isArray(old.runtimes))
    throw new Error('Snapshot anterior inválido ou alterado.');
  return old;
}

export function fingerprint(value) {
  const {schema,toolVersion,inputs,runtimes,packages,components,environments,architecture,historicalPSR,issues}=value;
  return digest({schema,toolVersion,inputs,runtimes,packages,components,environments,architecture,historicalPSR,issues});
}

function revision(path) {
  try { return git('rev-parse','--verify','HEAD:'+path); } catch { return null; }
}

function codeAt(path) {
  const tree = revision(path);
  return { path, tree, state:tree && existsSync(source(path)) ? 'code-observed' : 'unknown',
    scope:'git-head-path',source:'git:HEAD:'+path,confidence:'tracked-tree', sourceRevision:tree ? git('log','-1','--format=%H','HEAD','--',path) : null };
}

function hashFiles(files) {
  const state = createHash('sha256');
  for (const path of [...new Set(files)].sort()) state.update(path).update('\0').update(fileHash(path) ?? 'missing').update('\0');
  return state.digest('hex');
}

// Hash a bounded source slice, including tracked, unstaged and new scanner inputs.
// Never read env files, sessions, databases or build output as source manifests.
function sourceInputs(config) {
  const paths = config.runtimes.map(item=>item.app);
  const files = git('ls-files','--cached','--others','--exclude-standard','-z','--',...paths)
    .split('\0').filter(file => file && !/(?:^|\/)(?:node_modules|dist|data|sessions|\.next|backups|\.orbit)\//.test(file)
      && (/\.[cm]?[jt]sx?$/.test(file) || /\/(?:package|product\.profile|orbit\.shared-lock|core-version|tsconfig)\.json$/.test(file) || productContractFile(file)));
  return files;
}

// Cache the costly source-only PSR per host. The observer deliberately never caches Git or OAM.
export function scanRuntime(config, runtime, cacheKey, previous, scan=inspectRuntime) {
  const prior = previous?.runtimes?.find(item=>item.id===runtime.id && item.cacheKey===cacheKey);
  const valid = prior?.known && digest(prior.known)===previous.inputs[runtime.app+'/contracts'];
  return {known:valid ? prior.known : scan(config,runtime), hit:Boolean(valid)};
}

function inspectRuntime(config, runtime) {
  const result = preflight({root,config},runtime.id);
  const psr = projectState(result,config,root).runtimes.find(r=>r.id===runtime.id);
  if (!psr?.known) throw new Error('PSR sem catálogo verificável: '+runtime.id);
  const modules = psr.known.plugins.map(p=>({
    id:p.id, version:p.version, registered:p.registeredInSource, path:p.source, sha256:p.sourceSha256,
    contractSha256:p.contractSha256, parent:p.parentPlugin, dependencies:p.dependencies,
  }));
  return {
    scope:'psr/source-known', core:psr.known.coreVersion, packages:psr.known.sharedPackageVersions,
    contracts:psr.known.externalContractHashes, modules, projection:psr.projectionSummary,
    drift:psr.projections.map(({path,package:id,classification})=>({path,id,classification})),
    findings:psr.findings.map(({status,code,path,plugin})=>({status,code,path,plugin})),
  };
}

function byId(items, key) {
  return Map.groupBy(items,item=>item[key]);
}

export function compareRegistry(runtimes, applications) {
  const changes = [];
  const report = (path, reason, evidence) => changes.push({path,reason,evidence,action:'report-only'});
  const paths = byId(runtimes,'app');
  const registry = byId(applications,'path');
  for (const [label,rows] of [['runtimes',runtimes],['applications',applications]]) {
    for (const field of ['id', label==='runtimes'?'app':'path'])
      for (const [key,items] of byId(rows,field)) if (items.length>1)
        report(label+'.'+field+'.'+key,'duplicate-identity',items.map(item=>item.id));
  }
  const orphans = [];
  for (const row of applications) {
    const matches = paths.get(row.path) ?? [];
    if (!matches.length) {
      report('registry.applications.'+row.id,'registry-without-runtime',row.path);
      orphans.push(row.id);
    } else if (matches.length===1) {
      for (const port of ['webPort','apiPort']) if (row[port] !== matches[0][port])
        report('registry.applications.'+row.id+'.'+port,'port-divergence',{declared:row[port],configured:matches[0][port]});
    }
  }
  for (const row of runtimes) if (!registry.has(row.app))
    report('runtimes.'+row.id,'runtime-without-registry',row.app);
  return { changes, orphans };
}

function runtimeRows(config, applications, inputs, previous, toolVersion) {
  const files = sourceInputs(config);
  const packages = config.sharedPackages.map(pkg=>({
    id:pkg.id, path:pkg.path, version:pkg.version, code:codeAt(pkg.path),
    sha256:hashFiles([pkg.path+'/package.json',...pkg.files.map(ref=>pkg.path+'/'+ref.source)]),
  }));
  for (const pkg of packages) inputs[pkg.path] = pkg.sha256;
  const runtimes = [], rescanned = [], reused = [];
  for (const runtime of config.runtimes) {
    const path = runtime.app;
    const manifest = fileHash(path+'/package.json');
    inputs[path+'/package.json'] = manifest;
    const matches = applications.filter(r=>r.path===path);
    const app = matches.length===1 && applications.filter(r=>r.id===matches[0].id).length===1 ? matches[0] : null;
    const code = codeAt(path);
    code.commit = git('rev-parse','HEAD');
    code.treeObject = 'HEAD:'+path;
    inputs[path+'/head-tree'] = code.tree;
    inputs[path+'/contract'] = digest({runtime,application:app});
    const projections = config.sharedPackages.flatMap(pkg => pkg.files
      .filter(f=>!f.runtimes || f.runtimes.includes(runtime.id)).map(f=>path+'/'+f.target));
    const sources = hashFiles([...files.filter(file=>file.startsWith(path+'/')),...projections]);
    const affected = config.sharedPackages.filter(pkg=>pkg.files.some(file=>!file.runtimes||file.runtimes.includes(runtime.id)));
    const cacheKey = digest({schema,toolVersion,node:process.version,tree:code.tree,sources,runtime,
      shared:affected.map(pkg=>[pkg.id,pkg.version,pkg.files,inputs[pkg.path]])});
    const {known,hit} = scanRuntime(config,runtime,cacheKey,previous);
    (hit ? reused : rescanned).push(runtime.id);
    inputs[path+'/sources'] = sources;
    inputs[path+'/contracts'] = digest(known);
    runtimes.push({
      id:runtime.id,path,stage:'host-alias',code,manifest,sources,cacheKey,known,plugins:known.modules.length,
      registeredPlugins:known.modules.filter(p=>p.registered).length,scope:'workspace-config',
      environmentTargets:[], dataAuthority:'not-inspected',
      diagnostics:known.findings, registry:app ? { state:'contract-observed',id:app.id,
        ports:[app.webPort,app.apiPort],sha256:digest(app) } : {state:'unknown',id:null},
    });
  }
  return { packages,runtimes,cache:{reused,rescanned} };
}

function architectureEvidence(mapping, inputs) {
  const sourcePath = 'tools/orbit/architecture/registry.mjs';
  const owners = 'tools/orbit/architecture/component-metadata.mjs';
  const key = 'shared/architecture-registry-and-scaffold';
  const knowledge = reviewedSharedKnowledge(root,[sourcePath,owners],undefined,key);
  const latest = readRecordHistory(root,...key.split('/')).at(-1);
  const record = latest ? { path:latest.path,sha256:latest.hash,digest:latest.record.digest,
    revision:latest.record.revision,capturedAt:latest.record.capturedAt } : null;
  const projected = fileHash(projectionPath), canonical = sha(JSON.stringify(architecture,null,2)+'\n');
  const missing = [];
  const nodes = architecture.nodes.map(node=>{
    const path = node.ownership.source;
    if (!existsSync(source(path))) missing.push(node.id);
    return { id:node.id, module:node.ownership.module, path, version:node.ownership.version,
      owner:node.parent, dependencies:node.dependencies, contracts:node.contracts,
      diagnostics:node.status, sourceHash:fileHashIfRegular(path) };
  });
  const viewIds = new Set(architecture.views.map(v=>v.id));
  const references = mapping.map(({original,current})=>({original,current,linked:viewIds.has(current)}));
  const dangling = architecture.relations.filter(edge=>![edge.from,edge.to].every(id=>nodes.some(n=>n.id===id)))
    .map(({id})=>id);
  inputs[projectionPath]=projected;
  inputs[sourcePath]=fileHash(sourcePath);
  inputs[owners]=fileHash(owners);
  inputs['architecture/canonical']=canonical;
  inputs['knowledge/'+key]=digest({knowledge,record});
  return {source:sourcePath,schema:architecture.schema,canonical,projection:projectionPath,projected,aligned:canonical===projected,
    nodes,relations:architecture.relations.length,missing,dangling,references,knowledge,record};
}

function fileHashIfRegular(path) {
  const location = source(path);
  return existsSync(location) && lstatSync(location).isFile() ? sha(readFileSync(location)) : null;
}

function historicalPSR(inputs) {
  const state = read(source(psrPath));
  const probe = state.observabilityProbe;
  if (state.schemaVersion!==1 || state.operation!=='project-state' || state.scope!=='source-known' || !state.readOnly || state.written)
    throw new Error('Contrato PSR incompatível.');
  inputs[psrPath]=fileHash(psrPath);
  return {source:psrPath,sha256:inputs[psrPath],scope:'historical-runtime-only',revision:state.git?.head??null,
    observedAt:probe?.observedAt??null, telemetry:state.runtimes.map(r=>({
      id:r.id, status:r.observed?.telemetry?.status ?? 'unknown',
    }))};
}

export function scopedTargets(plan) {
  const stages = plan.targets.filter(t=>t.component==='control').map(t=>({
    id:t.id.replace(/^control/,'acm'), component:'acm', repository:t.repository, registryId:null,
    stage:t.stage, branch:t.branch, kind:'service-contract', path:plan.acm.candidatePath,
    policy:t.policy, desired:null, version:null,
  }));
  return [...plan.targets,...stages];
}

// A stage is always the registry target, never the legacy name of its host.
export function reconcileTargets(plan, runtimes, observations, candidates, provenance, changes) {
  const rows = [];
  const queue = [];
  const identities = new Map();
  const seenPaths = new Map();
  const mappings = Object.fromEntries(plan.projects.map(project=>[project.id,project]));
  const targets = scopedTargets(plan);
  const inspect = (path,reason,evidence) => changes.push({path,reason,evidence,action:'report-only'});
  for (const target of targets) {
    const {id,stage,component,registryId,branch,repository,kind,policy} = target;
    const product = mappings[component];
    const runtime = registryId === null ? null : runtimes.find(r=>r.registry.id === registryId);
    // A host alias is the source of a contract, not a binding to a live stage.
    const path = product?.source ?? target.path;
    const candidate = candidates[id] ?? null;
    const record = observations.get(id);
    const {facts,pending,...limits} = operationalFacts(target,record,provenance);
    const isCore = kind==='validation';
    const desired = { state:'planned', authority:'G02-local', version:target.version??null,
      revision:target.desired, branch, policy, codeTree:product?.sourceTree??null };
    if (!seenPaths.has(path) && component!=='control' && component!=='acm') seenPaths.set(path,codeAt(path));
    const code = seenPaths.get(path) ?? null;
    const localRef = candidate ? {...candidate,state:'git-ref-observed',confidence:'local-only'} : null;
    if (component==='acm' && !facts.registry.value) {
      pending.push('service');
      facts.service = {...operationalFacts(target,null,provenance).facts.registry,
        owner:'CONTROL / G18',source:plan.acm.candidatePath,
        retry:'Apresentar registro do serviço ACM e contrato versionado independente.'};
    }
    if (!candidate && component!=='acm') {
      const absent = operationalFacts(target,null,provenance).facts.registry;
      pending.push('repository');
      facts.repository = {...absent,owner:component==='control'?plan.control.owner:'Forge / G02',source:repository+'.git/refs/heads/'+branch,
        retry:'Disponibilizar identidade Git e ref local do candidato G02 ao operador.'};
    }
    if (candidate && target.desired && candidate.revision!==target.desired)
      inspect(id+'.branch','candidate-ref-diverged',{planned:target.desired,observed:candidate.revision});
    if (candidate && product && candidate.tree !== product.sourceTree)
      inspect(id+'.tree','split-tree-diverged',{extracted:product.sourceTree,observed:candidate.tree});
    if (candidate && !candidate.localCheckout)
      inspect(id+'.localCheckout','candidate-checkout-unobserved',{ref:candidate.source,scope:'local-git-only'});
    if (product && code.tree !== product.sourceTree)
      inspect(id+'.source','extraction-source-changed',{extracted:product.sourceTree,current:code.tree});
    if (runtime && (runtime.registry.state!=='contract-observed' || runtime.path!== (product ? path+'/app':path)))
      inspect(id+'.registry','target-path-mismatch',registryId);
    if (facts.mount.value && facts.deployment?.value && facts.mount.value!==facts.deployment.value.revision)
      inspect(id+'.mount','deployed-mount-mismatch',{mounted:facts.mount.value,deployed:facts.deployment.value.revision});
    if (record) {
      if (identities.has(record.identity))
        inspect(id+'.identity','duplicate-physical-identity',identities.get(record.identity));
      identities.set(record.identity,id);
    }
    if (registryId && !isCore && !runtime)
      inspect(id+'.registry','unresolved-runtime-binding',registryId);
    if (facts.mount.value && candidate && candidate.revision!==facts.mount.value)
      inspect(id+'.mount','candidate-mount-mismatch',{git:candidate.revision,mounted:facts.mount.value});
    if (pending.length) queue.push({target:id,fields:pending,evidence:'environments/'+id+'/facts'});
    rows.push({id,component,repository,stage,kind,registryId,host:runtime?.id??null,plannedPath:target.path,
      code, desired, candidate:localRef, facts,
      contract:{id,registryId,source:'G02_EVIDENCE',authority:'reserved',sha256:digest(target),
        sourceContract:runtime?.registry.sha256??null,version:target.version??runtime?.known.core??null},
      registryBinding:runtime?.registry.state==='contract-observed'?'workspace-contract':
        isCore?'validation-policy':component==='acm'?'supervisor-capability':'planned-or-unknown',
      scope:component==='acm'?'contract-stage':isCore?'validation-only':'runtime-target',...limits, deploymentPolicy:isCore?'validation-only':policy,
      comparison:{localRefVsDesired:!candidate || !desired.revision?'unknown':candidate.revision===desired.revision?'same':'different',
        mountedVsRelease:!facts.mount.value || !facts.deployment?.value?'unknown':
          facts.mount.value===facts.deployment.value.revision?'same':'different'}});
  }
  return { rows,queue };
}

function components(plan, registry, inputs) {
  const shared = {};
  for (const id of ['core','ui']) {
    const node=registry.nodes.find(n=>n.id===id);
    const path=dirname(node.path);
    shared[id] = {...codeAt(path), version:node.version, state:revision(path)?'code-observed':'unknown',deployment:'not-standalone'};
  }
  const path = plan.acm.source;
  inputs[path]=fileHash(path);
  const operations = registry.nodes.find(n=>n.id==='control');
  return { ...shared,
    control:{state:'local-candidate-only',source:plan.control.owner,repository:plan.control.repository,
      candidateHash:plan.control.sourceHash,operationalAuthority:false,stages:plan.control.stages,
      existingAdministration:{id:operations.id,path:operations.path,scope:'workspace-only'},owner:plan.control.owner},
    acm:{state:inputs[path]?'contract-source-observed':'unknown',path,sourceHash:inputs[path],code:codeAt(path),
      intended:plan.acm.candidatePath,owner:plan.acm.owner,authority:'planned',sourceDoesNotProveService:true},
  };
}

export function inventory({previous,fixture=false,directory,observations,pin,previousHash,checkedAt}={}) {
  const baseline=git('rev-parse','HEAD');
  if (checkedAt && (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(checkedAt) ||
      !Number.isFinite(Date.parse(checkedAt)) || new Date(checkedAt).toISOString()!==checkedAt))
    throw new Error('Corte inválido. Use UTC ISO 8601 com milissegundos.');
  if (previousHash && !previous) throw new Error('Hash sem inventário de origem.');
  const provenance={revision:baseline,checkedAt:checkedAt??new Date(git('show','-s','--format=%cI',baseline)).toISOString(), timezone:'UTC',
    clock:checkedAt?'operator-cut':'git-commit-cut', commitTimeIsNotLiveObservation:true};
  const inputs={'orbit.workspace.json':fileHash('orbit.workspace.json'),'environment-catalog.json':fileHash(registryPath)};
  const {g02,mapping,reused,prior,sourceHashes} = historicalInputs(inputs);
  const plan=g02.topology;
  const config=loadWorkspaceConfig(root);
  for (const runtime of config.runtimes) source(runtime.app);

  const applications=read(source(registryPath)).applications;
  if (fixture) {
    applications.push({id:'orphan-fixture',path:'products/missing/app'});
    applications[0].apiPort = -1;
  }
  const old = priorInventory(previous,previousHash);
  const targets = scopedTargets(plan);
  const operational = readObservations(observations,pin,targets,provenance.checkedAt);
  const candidates = inspectCandidates(root,directory??g02.directory,plan.targets);
  const version=hashFiles([
    'tools/orbit/reverse-inventory.mjs','tools/orbit/inventory-observations.mjs','tools/orbit/catalog.mjs','tools/orbit/product-contracts.mjs','tools/orbit/source-parser.mjs','tools/orbit/architecture/value-gate.mjs',
    'tools/orbit/preflight.mjs','tools/orbit/shared.mjs','tools/orbit/workspace-config.mjs','tools/orbit/topology.mjs',
    'tools/orbit/runtime-module-dependencies.mjs','tools/orbit/dependency-cycles.mjs','tools/orbit/diff-analysis.mjs',
    'tools/orbit/architecture/registry.mjs','tools/orbit/architecture/component-metadata.mjs',
    'tools/orbit/knowledge-reconciliation.mjs','package.json','forge/app/package-lock.json',
    'forge/app/node_modules/typescript/package.json','forge/app/node_modules/typescript/lib/typescript.js',
  ]);
  inputs['toolchain']=version;
  const {packages,runtimes,cache} = runtimeRows(config,applications,inputs,old,version);
  const registry=architectureEvidence(mapping,inputs);
  const psr=historicalPSR(inputs);
  if (pin) inputs['observations/export']=pin;
  const {changes,orphans} = compareRegistry(config.runtimes,applications);
  const {rows,queue}=reconcileTargets(plan,runtimes,operational,candidates,provenance,changes);
  for (const row of rows) {
    const alias = runtimes.find(runtime=>runtime.id===row.host);
    if (alias) alias.environmentTargets.push(row.id);
  }
  const parts=components(plan,registry,inputs);
  for (const target of rows) {
    if (target.code) target.code.sha256 = digest({path:target.code.path,tree:target.code.tree});
    if (target.candidate) target.candidate.sha256 = digest(target.candidate);
    if (target.kind==='validation') target.validationHost = config.validationEnvironments.find(item=>item.id==='core')?.integrationRuntime??null;
  }
  const registeredPaths = new Set(plan.targets.map(t=>t.registryId).filter(Boolean));
  for (const app of applications) if (!registeredPaths.has(app.id))
    changes.push({path:'registry.applications.'+app.id,reason:'outside-approved-topology',
      action:'review-scope',evidence:app.path});
  for (const runtime of runtimes) {
    if (runtime.registry.id && !registeredPaths.has(runtime.registry.id))
      changes.push({path:runtime.path,reason:'stage-binding-unknown',action:'review-scope',evidence:runtime.registry.id});
    const modules = runtime.known.modules;
    const keys = new Set(modules.map(item=>item.id));
    for (const [key,items] of Map.groupBy(modules,item=>item.id)) {
      if (items.length>1)
        changes.push({path:runtime.id+'.plugins.'+key,action:'review-sources',reason:'duplicate-plugin',evidence:items.map(item=>item.path)});
      for (const item of items) for (const dependency of item.dependencies) {
        if (!keys.has(dependency))
          changes.push({path:item.path,action:'report-only',reason:'missing-dependency',evidence:{runtime:runtime.id,dependency}});
      }
    }
  }
  if (fixture) changes.push({path:'fixture/artifacts/unclaimed',action:'quarantine-proposal-only',
    reason:'artifact-without-owner',evidence:'fixture-orphan',preserveSource:true});

  for (const item of rows) {
    // Evidence timestamps describe the collection; a new cut alone does not alter a fact.
    const facts=Object.fromEntries(Object.entries(item.facts).map(([name,{checkedAt,revision,...fact}])=>[name,fact]));
    inputs['target/'+item.id]=digest({...item,facts});
  }
  inputs['architecture/modules']=digest(registry.nodes);
  inputs['components']=digest(parts);
  inputs['registry/applications']=digest(applications);
  inputs['PSR/historical']=digest(psr);
  inputs['plan/targets']=digest(plan.targets);
  for (const component of new Set(rows.map(row=>row.component))) {
    const stages = rows.filter(row=>row.component===component).map(row=>row.stage);
    for (const expected of ['dev','homolog','prod'])
      if (stages.filter(stage=>stage===expected).length!==1) throw new Error('Escopo incompleto ou duplicado: '+component+'/'+expected);
  }
  if (!registry.aligned) changes.push({path:projectionPath,action:'regenerate-projection-after-review',reason:'architecture-version-drift',
    evidence:{from:registry.projected,to:registry.canonical}});
  for (const path of registry.knowledge.staleSources??[]) changes.push({path,action:'review-source',reason:'stale-knowledge',evidence:registry.record?.path});
  for (const id of registry.missing) changes.push({path:'architecture.nodes.'+id,action:'report-only',reason:'missing-source',evidence:registry.source});
  for (const runtime of runtimes) for (const drift of runtime.known.drift)
    changes.push({path:drift.path,action:'review-projection',reason:drift.classification,evidence:runtime.id});
  const delta=old?compareInputs(inputs,old.inputs):null;
  const archiveInputs = Object.fromEntries(Object.keys(prior.inputs).map(path=>[
    path,path===registryPath.split('/').at(-1)?inputs[path]:fileHash(path),
  ]));
  const snapshot={schema,toolVersion:version,inputs,runtimes,packages,components:parts,environments:rows,
    architecture:registry,historicalPSR:psr,issues:changes};
  const resultHash=fingerprint(snapshot);
  const priorInputs=Object.fromEntries(Object.keys(sourceHashes).map(path=>[path,fileHash(path)]));
  const references={...reused};
  const owners = Object.fromEntries(rows.map(row=>[row.id,row.component]));
  const scopedIssues = changes.map(row=>{
    const [object,field]=row.path.split('.');
    const scope = owners[object];
    const group = scope ? 'G02/'+scope+'/'+field : row.reason==='stale-knowledge' ? 'OKE/architecture' : row.path;
    return {...row,group};
  });
  const exceptions = [...Map.groupBy(scopedIssues,row=>row.group)].map(([group,items])=>({
    group, count:items.length, reasons:[...new Set(items.map(row=>row.reason))],
    evidence:items.map(item=>item.path),
    owner:group.startsWith('G02/')?'Forge / G02':group.startsWith('OKE/')?'Architecture / G24':'Workspace / G27',
    action:'review-before-change',
  }));
  const environmentDiff=Object.fromEntries([...new Set(rows.map(r=>r.component))].map(component=>{
    const group=rows.filter(r=>r.component===component);
    return [component,Object.fromEntries(group.map(item=>[item.stage,{
      planned:item.desired.revision,git:item.candidate?.revision??null,checkout:item.candidate?.localCheckout?.revision??null,
      mounted:item.facts.mount.value,deployed:item.facts.deployment?.value?.revision??null,
      authority:item.operationalAuthority,
    }]))];
  }));
  if (git('rev-parse','HEAD')!==baseline) throw new Error('HEAD mudou durante inspeção; repetir leitura.');
  return { ...snapshot, baseline, provenance, fingerprint:resultHash, cache, delta, environmentDiff,
    evidenceScopes:{
      code:{source:'Git HEAD:<path>',scope:'versioned-directory',hash:'tree',confidence:'direct'},
      psr:{source:'tools/orbit/preflight.mjs',scope:'host-alias',hash:'inputs[path/contracts]',confidence:'static'},
      registry:{source:registryPath,scope:'runtime-contract',hash:inputs[registryPath],confidence:'declared'},
      plan:{source:references.G02_EVIDENCE.path,revision:plan.baseline,scope:'desired-only',hash:references.G02_EVIDENCE.sha256,confidence:'historical'},
      git:{source:'G02 local bare candidates',scope:'local-ref-and-worktree',hash:'candidate.sha256',confidence:'local-only'},
      operational:{source:pin?'sanitized-export':'not-supplied',hash:pin??null,scope:'as-of-only',confidence:pin?'reported':'unknown'},
      knowledge:{source:registry.record?.path,hash:registry.record?.sha256,scope:'shared',confidence:registry.knowledge.status},
    },
    coverage:{registered:runtimes.length,planned:plan.targets.length,acmScopes:rows.length-plan.targets.length,
      refs:Object.keys(candidates).length,worktrees:Object.values(candidates).filter(ref=>ref.localCheckout).length,
      observations:operational.size,missingFacts:queue.reduce((n,row)=>n+row.fields.length,0),authorizedActions:0},
    evidence:{references,priorFingerprint:prior.fingerprint,legacyInputs:compareInputs(archiveInputs,prior.inputs),legacyDelta:compareInputs(priorInputs,sourceHashes),
      source:registryPath,version:plan.schema,sha256:inputs[registryPath],scope:'workspace-contract',confidence:'declared'},
    sourcePolicy:{release:'requires-deployment-receipt',live:'not-inspected',git:'local-only',
      evidenceRevision:baseline,cut:provenance.checkedAt,hash:'sha256',timeZone:'UTC',
      scopes:['git-head-path','psr/source-known','registry-declaration','historical','candidate-worktree-head','operator-supplied','unknown'],
      noLiveConnections:true,noRuntimeStart:true,authorization:'read-only',inferenceCalls:0},
    orphans,plan:{mode:'dry-run',changes:scopedIssues,orphans,exceptions,unknowns:queue,preserveHistory:true,applied:[],destructiveActions:0,
      after:{registryChanged:false,operationsChanged:false},promotionReady:false},
  };
}

export function execute(_command,args) {
  const {values} = parseArgs({args,options:{
    previous:{type:'string'},'fixture-orphan':{type:'boolean'},directory:{type:'string'},
    observations:{type:'string'},sha256:{type:'string'},'previous-sha256':{type:'string'},'checked-at':{type:'string'},
  }});
  return inventory({previous:values.previous,fixture:values['fixture-orphan'],directory:values.directory,
    observations:values.observations,pin:values.sha256,previousHash:values['previous-sha256'],checkedAt:values['checked-at']});
}
