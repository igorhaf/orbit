import {controlContract} from './control-registry.mjs';
/** Local candidate only. Run without a directory to inspect the plan. */
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, realpathSync, statSync} from 'node:fs';
import {resolve, join, dirname, basename} from 'node:path';
import {createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
import {loadWorkspaceConfig} from './workspace-config.mjs';
import {buildCatalog} from './catalog.mjs';
import {inspectShared, safePath} from './shared.mjs';

const root = resolve(import.meta.dirname, '../..');
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], {
  encoding:'utf8', stdio:['ignore','pipe','pipe'], maxBuffer: 8*1024*1024
}).trim();
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const products = ['rumo','gastro-oceanica'];
const components = [
  ['workspace','orbit','orbit','workspace/app'], ['forge','orbit','orbit-dev','forge/app'],
  ['core','orbit','core','packages/orbit-core'],
  ...products.map(id => [id,id,id,'.'])
];
const stages = ['dev','homolog','prod'];

export function validateTargets(targets) {
  const identities = new Set(), ports = new Set();
  for (const target of targets) {
    for (const key of ['id','branch','tools','data','permissions','config','process','worktree','database','credentialScope']) {
      const value = target[key];
      if (value === null && target.component === 'core' && ['data','process','database','credentialScope'].includes(key)) continue;
      if (!value || identities.has(key+':'+value)) throw new Error('Conflito de '+key);
      identities.add(key+':'+value);
    }
    if (target.component==='core' && (target.ports.length || target.process || target.data || target.database))
      throw new Error('Core exige validação isolada');
    if (target.component!=='core' && target.ports.length!==2) throw new Error('Par de portas obrigatório');
    for (const port of target.ports) {
      if (!Number.isInteger(port) || port < 1024 || port > 65535 || ports.has(port)) throw new Error('Conflito de porta');
      ports.add(port);
    }
  }
}

function generation(dir, runtime) {
  const profile = read(join(dir,'product.profile.json'));
  const lock = read(join(dir,'app/orbit.shared-lock.json'));
  if (profile.id !== runtime.id || profile.app !== runtime.app || lock.runtime !== runtime.id ||
      profile.aiCodeDevelopment !== false) throw new Error('Escopo de produto divergente');
  return {version:read(join(dir,'app/apps/api/package.json')).version,
    shared:lock.packages.map(({id,version,integrity})=>({id,version,integrity})),
    capabilities:profile.plugins.enabled, scope:profile.id, profileHash:hash(profile)};
}

function prepare(repo, branch, source, commit) {
  mkdirSync(repo,{mode:0o700});
  git(repo,'init','--quiet','--bare','-b',branch);
  git(repo,'fetch','--quiet','--no-tags',source,commit);
  git(repo,'update-ref','refs/heads/'+branch,commit,'');
}

function verify(repo, branch, commit, tree) {
  if (git(repo,'rev-parse',branch)!==commit || git(repo,'rev-parse',branch+'^{tree}')!==tree)
    throw new Error('Referência ou árvore divergente em '+branch);
}

export function topology({baseline='HEAD', directory, apply=false}={}) {
  const commit = git(root,'rev-parse','--verify','--end-of-options',baseline+'^{commit}');
  const config = loadWorkspaceConfig(root);
  const registry = read(join(root,'workspace/app/apps/api/config/environment-catalog.json'));
  const selected = config.runtimes.filter(r=>products.includes(r.id));
  if (git(root,'rev-parse','--is-shallow-repository')!=='false') throw new Error('Origem incompleta');
  if (git(root,'status','--porcelain','--','products','orbit.workspace.json','packages',
      'workspace/app/apps/api/config/environment-catalog.json') ||
      git(root,'diff','--name-only',commit,'--','products','orbit.workspace.json','packages',
      'workspace/app/apps/api/config/environment-catalog.json')) throw new Error('Baseline de origem divergente');
  const shared = inspectShared({root,config:{...config,runtimes:selected}});
  if (shared.diagnostics.length || shared.projections.length || shared.locks.length)
    throw new Error('Projeções compartilhadas divergentes');
  const catalog = buildCatalog(root,{...config,runtimes:selected},null,{cache:false});
  if (!catalog.ok) throw new Error('Incompatibilidade no catálogo');
  const projects = products.map(id=>{
    const runtime = selected.find(r=>r.id===id);
    const source = 'products/'+id;
    const version = generation(join(root,source),runtime);
    const plugins = catalog.runtimes.find(r=>r.id===id).plugins.filter(p=>p.registered);
    if (version.capabilities.some(name=>!plugins.some(p=>p.id===name)) ||
        version.shared.some(pkg=>!config.sharedPackages.some(p=>p.id===pkg.id && p.version===pkg.version)))
      throw new Error('Contrato incompatível em '+id);
    const observed = registry.applications.find(app=>app.id===id);
    const profile = read(join(root,source,'product.profile.json'));
    if (observed?.webPort!==profile.ports.web || observed?.apiPort!==profile.ports.api)
      throw new Error('Portas do perfil divergentes');
    return {id,source,repository:id,externalApp:'app',database:profile.database.name,
      link:'products/'+id,sharedFiles:shared.projectionStates.filter(row=>row.runtime===id).length,projectEnvironmentId:id,sourceTree:git(root,'rev-parse',commit+':'+source),
      sourceRevision:git(root,'log','-1','--format=%H',commit,'--',source),...version,
      plugins:plugins.map(({id,version})=>({id,version})),remote:null,externalCommit:null};
  });
  if (new Set(projects.map(p=>p.database)).size!==projects.length) throw new Error('Banco compartilhado');
  const targets = components.flatMap(([component,repository,registryId,path],index)=>{
    const app = registry.applications.find(a=>a.id===registryId);
    const product = projects.find(p=>p.id===component);
    if (registryId && component!=='core' && app?.path!==(product?product.source+'/app':path))
      throw new Error('Registro divergente em '+component);
    return stages.map((stage,i)=>{
      const id = component+(stage==='prod'?'':stage==='homolog'?'-hom':'-'+stage);
      const core = component==='core';
      const ports = core ? [] : i===2 && app ? [app.webPort,app.apiPort] : [16000+index*10+i*2,16001+index*10+i*2];
      return {id,component,repository,registryId,stage,branch:id,worktree:'trees/'+id,path,
        kind:core?'validation':component==='control'?'native-supervisor':'application',
        policy:core?'validation-only':['on-demand','on-demand','approved-only'][i],
        configState:'reserved',operationalAuthority:false,
        baseline:commit,desired:repository==='orbit'?commit:null,mounted:null,deployed:null,
        artifact:null,tag:null,version:product?.version??null,config:'config/'+id,
        database:core?null:stage==='prod' && product?product.database:id.replaceAll('-','_'),
        credentialScope:core?null:'credentials/'+id,tools:'tools/'+id,
        ports,data:core?null:'data/'+id,process:core?null:'native-'+id,permissions:'scope/'+id};
    });
  });
  validateTargets(targets);
  const plan = {schema:'orbit.topology/1',baseline:commit,mode:'plan',projects,targets,
    registry:'workspace/app/apps/api/config/environment-catalog.json',
    control:controlContract(),
    generation:{executor:'forge',interface:'workspace',foundation:'core',ui:'packages/orbit-ui',promotion:'blocked'},
    supervisor:{repository:'orbit',path:'control',bios:'control/bios.mjs',branch:'main',stages:['main']},
    featureParent:'<component>-dev',featureBranch:'feature/<goal>',
    compatibility:{source:commit,products:products,gate:'catalog+shared-lock+tree',projection:'products/<id>/app -> <id>.git:app'},
    management:{registry:'workspace',execution:'forge',projectKey:'project_environment_id',bindings:'preserve-existing'},
    acm:{repository:'orbit',source:'forge/app/apps/api/src/plugins/ai/codex-provider.ts',
      sourceRevision:git(root,'log','-1','--format=%H',commit,'--','forge/app/apps/api/src/plugins/ai/codex-provider.ts'),
      candidatePath:'orbit-control/services/acm',versioning:'independent-semver',owner:'control',status:'planned'}};
  if (!directory) {
    if (apply) throw new Error('Diretório externo obrigatório');
    return plan;
  }
  const base = resolve(directory);
  if (dirname(base)!==dirname(root) || realpathSync(dirname(base))!==dirname(root) ||
      !/^orbit-g02-[a-zA-Z0-9_-]+$/.test(basename(base))) throw new Error('Use um diretório irmão orbit-g02-<id>');
  if (existsSync(base)) apply=false;
  if (apply) mkdirSync(base,{mode:0o700});
  if (!statSync(base).isDirectory() || realpathSync(base)!==base) throw new Error('Diretório inválido');
  if ((statSync(base).mode & 0o077) || statSync(base).uid!==process.getuid())
    throw new Error('Diretório deve ser privado do operador');
  const orbit = safePath(base,'orbit.git');
  if (apply) prepare(orbit,'workspace-dev',root,commit);
  for (const repository of ['orbit',...products]) {
    const repo = safePath(base,repository+'.git');
    const project = projects.find(p=>p.id===repository);
    const dev = targets.find(t=>t.repository===repository && t.stage==='dev');
    const dir = safePath(base,dev.worktree);
    if (apply && project) {
      const split = git(safePath(base,'trees/workspace-dev'),'subtree','split','--quiet','--prefix='+project.source,commit);
      prepare(repo,dev.branch,orbit,split);
    }
    if (git(repo,'rev-parse','--is-bare-repository')!=='true' || git(repo,'remote')) throw new Error('Repositório local divergente');
    const tip = project ? git(repo,'rev-parse',dev.branch) : commit;
    if (git(repo,'rev-parse','--is-shallow-repository')!=='false') throw new Error('Histórico incompleto');
    const refs = git(repo,'for-each-ref','--format=%(refname)','refs/heads').split('\n');
    if (!apply && refs.length!==targets.filter(t=>t.repository===repository).length)
      throw new Error('Conjunto de branches divergente');
    if (project) {
      project.externalCommit = tip;
      project.sourceRef='refs/heads/'+dev.branch;
      project.localRepository=repository+'.git';
      project.worktree=dev.worktree;
      project.registryLink=registry.applications.find(app=>app.id===repository).path;
      project.historyCount = Number(git(repo,'rev-list','--count',tip));
      const lineage = (path, revision, paths) => git(path,'log','--format=%an%x00%ae%x00%at%x00%s',revision,'--',...paths);
      const original = lineage(root,commit,[project.source]);
      if (lineage(repo,tip,[])!==original) throw new Error('Histórico divergente em '+repository);
      project.lineageHash=hash(original);

    }
    for (const target of targets.filter(t=>t.repository===repository)) {
      if (apply && target!==dev) git(repo,'update-ref','refs/heads/'+target.branch,tip,'');
      verify(repo,target.branch,tip,project?.sourceTree??git(root,'rev-parse',commit+'^{tree}'));
      target.desired=tip;
    }
    if (apply) git(repo,'worktree','add','--quiet',dir,dev.branch);
    if (git(dir,'branch','--show-current')!==dev.branch || git(dir,'rev-parse','HEAD')!==tip ||
        git(dir,'status','--porcelain') || realpathSync(git(dir,'rev-parse','--git-common-dir'))!==repo)
      throw new Error('Worktree divergente em '+repository);
    dev.mounted=tip;
    dev.localPath=dev.worktree;
    dev.branchLink=repository+'.git/refs/heads/'+dev.branch;
    if (project) {
      const runtime = selected.find(r=>r.id===repository);
      const observed = generation(dir,runtime);
      if (hash(observed)!==hash(generation(join(root,project.source),runtime))) throw new Error('Projeção divergente');
    }
  }
  plan.mode='verified-local';
  return plan;
}

export function execute(_command,args) {
  const {values}=parseArgs({args,options:{
    baseline:{type:'string'},directory:{type:'string'},apply:{type:'boolean'}
  }});
  try {
    return topology(values);
  } catch (error) {
    if (error.status || error.stderr) throw new Error('Operação Git local recusada. Confira baseline, refs e destino externo.');
    throw error;
  }
}
