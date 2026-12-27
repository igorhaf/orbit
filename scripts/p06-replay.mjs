// Reproduz R10 offline. Não executa main.ts nem publica telemetria.
import {readFileSync as read, writeFileSync as write, mkdtempSync, rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {forgePackage} from '../tools/orbit/host-sources.mjs';
const ts=createRequire(forgePackage)('typescript');

const dir = 'Data Doc/GOAL_003_CONSOLIDADO';
const json = path => JSON.parse(read(path));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const git = rev => execFileSync('git', ['show',rev], {maxBuffer:4e6});
const receipt = 'Data Doc/GOAL_001_DIFF_MODULE_TARGET_EVIDENCE.json';
assert.equal(hash(read(receipt)), 'e641cd297d6562003738dfe03bfd85b6d9f202564dc8c7edfe449831c3b02af9');
const {baseline, scope, sourceHashes, liveObservation, actualDiff} = json(receipt);
const candidate = 'ded17d517cd657ca6363ebf0a7b045757d89a8fc';
const {historic, currentReconstruction} = json('Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P06_RECONSTRUCAO.json');
const groups = json(join(dir,'P06_GRUPOS_RASTREIO.json')).groups;
const files = [...scope].sort();
const roots = files.filter(p=>p.endsWith('/workspace-branding.ts')).map(p=>p.split('workspaces/')[0]);

// Confira a ligação no módulo sem inicializar a aplicação.
function registration(text) {
  const ast = ts.createSourceFile('main.ts',text,ts.ScriptTarget.Latest,true);
  const result = {};
  const line = node => ast.getLineAndCharacterOfPosition(node.getStart(ast)).line+1;
  const service = 'WorkspaceBrandingService';
  const controllers = ['WorkspaceBrandingController','PublicWorkspaceBrandingController'];
  const plugin = 'workspaceBrandingPlugin';
  function visit(node) {
    if (ts.isImportDeclaration(node) && node.moduleSpecifier.text === './workspaces/workspace-branding') {
      const imports = node.importClause.namedBindings.elements.map(el=>el.name.text);
      for (const name of [service,...controllers,plugin]) assert.ok(imports.includes(name),name);
      result.import = line(node);
    }
    if (ts.isCallExpression(node) && node.expression.getText(ast) === 'Module' && ts.isDecorator(node.parent)) {
      for (const prop of node.arguments[0].properties) {
        if (!ts.isPropertyAssignment(prop) || !ts.isArrayLiteralExpression(prop.initializer)) continue;
        const keys = {providers:[service],controllers}[prop.name.getText(ast)] ?? [];
        for (const el of prop.initializer.elements) {
          if (ts.isIdentifier(el) && keys.includes(el.text)) result[el.text] = line(el);
        }
      }
    }
    if (ts.isCallExpression(node) && node.expression.getText(ast)==='registry.register'
        && node.arguments[0]?.getText(ast)===plugin) result.plugin = line(node);
    ts.forEachChild(node,visit);
  }
  visit(ast);
  assert.deepEqual(Object.keys(result).sort(),['import','plugin',service,...controllers].sort());
  return result;
}

const bindings = {};
for (const root of roots) {
  const main = root+'main.ts';
  const spec = root+'workspaces/workspace-branding.spec.ts';
  const current = read(main,'utf8'), then = git(candidate+':'+main).toString();
  bindings[main] = {candidate:registration(then), current:registration(current), changed:current!==then};
  assert.match(read(spec,'utf8'),/from ['"]\.\/workspace-branding['"]/);
  for (const suffix of ['workspaces/workspace-branding.ts','workspaces/workspace-branding.controller.ts',
    'workspaces/workspace-branding.definition.ts','workspaces/workspace-branding.spec.ts',
    'adapters/workspace-branding.ts','application/workspace-branding.ts','domain/workspace-branding.ts',
    'infrastructure/workspace-branding-store.ts','ports/workspace-branding.ts']) {
    const path = root+suffix, digest = hash(read(path));
    assert.equal(digest,hash(git(candidate+':'+path)),path);
    if (files.includes(path)) assert.equal(digest,currentReconstruction.destinationHashes[path],path);
  }
}
const tmp = mkdtempSync(join(tmpdir(),'p06-'));
try {
  for (const name of ['diff-analysis','diff-module-targets','architecture-observation','shared','predicate-diff']) {
    const f = 'tools/orbit/'+name+'.mjs';
    const bytes = sourceHashes[f] ? read(join(dir,'P06_FONTES',name+'.mjs.txt')) : git(baseline+':'+f);
    if (sourceHashes[f]) {
      assert.equal(hash(bytes),sourceHashes[f],f);
      assert.equal(hash(bytes),historic.analyzerHashes[f],f);
    }
    write(join(tmp,name+'.mjs'),bytes);
  }
  write(join(tmp,'dsr-telemetry.mjs'),"export function publishForgeObservation(){throw Error('offline')}");
  const {impactObservation} = await import(join(tmp,'architecture-observation.mjs'));
  const {analyzeStructuralDiff} = await import(join(tmp,'diff-analysis.mjs'));
  const impactedFiles = [...files,...roots.flatMap(p=>[p+'main.ts',p+'workspaces/workspace-branding.spec.ts'])].sort();
  const structural = analyzeStructuralDiff(process.cwd(),files,ts,baseline);
  assert.deepEqual(structural.summary,actualDiff.summary);
  // O recibo conserva as contagens de seleção, sem a lista dos nove checks.
  const counters = liveObservation.observation.counters;
  const observation = impactObservation({files,impactedFiles,structural,runtimes:roots.map(()=>({plugins:[]})),
    checks:Array(counters.recommendedChecks),unknownFiles:[],projectedFiles:[],
    testSelection:{unit:roots,integration:[],browser:[],tooling:[]}});
  assert.equal(observation.referenceHash,liveObservation.observation.referenceHash);
  for (const [key,value] of Object.entries({...observation.counters,...observation.moduleTargetCounters,
    ...observation.semanticDetailCounters,...observation.relocationCounters})) assert.equal(value,counters[key],key);

  // Segunda leitura exclusivamente para detalhar os cinco grupos omitidos pelo limite de saída.
  const original = read(join(tmp,'diff-analysis.mjs'),'utf8');
  write(join(tmp,'details.mjs'),original.replaceAll('ordered.length<24','ordered.length<29')
    .replace('ordered.slice(0,24)','ordered.slice(0,29)'));
  const expanded = (await import(join(tmp,'details.mjs'))).analyzeStructuralDiff(process.cwd(),files,ts,baseline);
  assert.deepEqual(expanded.summary,structural.summary);
  const details = expanded.semanticReview.entries;
  assert.deepEqual(details.slice(0,24),structural.semanticReview.entries);
  assert.equal(details.length,29);
  assert.equal(groups.length,29);
  assert.equal(details.filter(d=>d.relocation).length,4);
  details.forEach((d,i)=>{
    const g = groups[i];
    assert.equal(g.id,i+1);
    assert.equal(d.symbol,g.symbol);
    assert.equal(Boolean(d.relocation),g.candidate);
    for (const [side,key] of [['source','before'],['destination','after']]) {
      const old = g['historic_'+side];
      assert.deepEqual(d[key+'Lines'],old.lines);
      if (old.lines.length) assert.deepEqual(d.relocation?.[side].paths ?? d.paths,old.paths);
      if (d.relocation) assert.deepEqual(d.relocation[side],old);
    }
  });
  const result = {baseline,candidate,referenceHash:observation.referenceHash,files,impactedFiles,bindings,
    structuralSha256:hash(JSON.stringify(structural)),groups:details.length,candidates:4,
    review:details.map((d,i)=>({id:i+1,symbol:d.symbol,kind:d.kind,before:d.beforeLines,after:d.afterLines,
      behavior:d.behavior,relocation:d.relocation?.id}))};
  const output = JSON.stringify(result,null,2)+'\n';
  if (process.argv[2]==='--print') process.stdout.write(output);
  else {
    assert.equal(output,read(join(dir,'P06_REPRODUCAO.json'),'utf8'));
    console.log('R10 OK | 29 grupos | 4 candidatos | 4 módulos | '+observation.referenceHash);
  }
} finally {
  rmSync(tmp,{recursive:true,force:true});
}
