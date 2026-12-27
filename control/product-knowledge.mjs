// Development metadata only. PostgreSQL retains the card and its ACL.
// No archival document, card body, user, clinical field or prompt is read.
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {join,resolve} from 'node:path';
import {readFileSync,writeFileSync,mkdirSync,lstatSync,realpathSync,renameSync,unlinkSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {runtimeEnvironment} from '../tools/orbit/plugin-state.mjs';
import {workspaceApi} from '../tools/orbit/host-sources.mjs';
import {layout,verifyDispatchInputs,verifyInitialComposition,repositoryMatrix} from './inventory.mjs';
import {lexical} from '../tools/orbit/core-knowledge.mjs';

const root=resolve(import.meta.dirname,'..'),require=createRequire(workspaceApi);
const hash=value=>createHash('sha256').update(value).digest('hex');
const check=(condition,reason)=>{if(!condition)throw Error(reason)};
const validCode=/^([A-Z0-9]+-)?CARD-[0-9]+$/;
const json=value=>JSON.stringify(value,null,2)+'\n';

export function partitionCards(components,rows){
  const grouped=new Map(components.map(c=>[c.id,[]])),seen=new Set();
  for(const {environment,code,revision,development} of rows){
    const matches=components.filter(c=>c.projectEnvironmentId===environment);
    check(matches.length===1,'unknown-or-ambiguous-environment');
    check(typeof code==='string'&&validCode.test(code)&&!seen.has(code),'invalid-card-code');
    check(Number.isSafeInteger(revision)&&revision>0&&(development===null||Number.isSafeInteger(development)&&development>0),'invalid-card-revision');
    const product=matches[0].id;
    grouped.get(product).push({schema:'orbita.card-reference/1',product,environment,code,revision,development});
    seen.add(code);
  }
  for(const list of grouped.values())list.sort((a,b)=>a.code<b.code?-1:a.code>b.code?1:0);
  return grouped;
}

function privateFile(file){
  const st=lstatSync(file,{throwIfNoEntry:false});
  if(!st)return null;
  check(st.isFile()&&st.nlink===1&&st.uid===process.getuid()&&!(st.mode&0o377)&&st.size<=8388608,'unsafe-card-reference');
  return readFileSync(file,'utf8');
}
export function publishCards(path,component,cards,mode){
  check(['--plan','--write','--verify'].includes(mode),'unknown-mode');
  check(realpathSync(path)===path&&lstatSync(path).isDirectory(),'unsafe-card-directory');
  const schema=join(path,'schema.json');
  check(realpathSync(schema)===schema&&lstatSync(schema).isFile(),'invalid-reference-schema');
  const validate=new (require('ajv'))().compile(JSON.parse(readFileSync(schema)));
  const {id,projectEnvironmentId}=component;
  const rows=partitionCards([component],cards).get(id);
  check(isDeepStrictEqual(rows,cards)&&rows.every(row=>validate(row)),'unexpected-card-fields');
  const manifest={schema:'orbita.card-index/1',product:id,environment:projectEnvironmentId,entries:rows.map(row=>({code:row.code,sha256:hash(json(row))}))};
  const content=json(manifest),directory=join(path,'local'),current=join(directory,'current.json');
  if(mode==='--write')mkdirSync(directory,{recursive:true,mode:0o700});
  const stat=lstatSync(directory,{throwIfNoEntry:false});
  if(stat)check(stat.isDirectory()&&stat.uid===process.getuid()&&!(stat.mode&0o077)&&realpathSync(directory)===directory,'unsafe-card-storage');
  const prior=privateFile(current);
  if(prior){
    const data=JSON.parse(prior);
    check(data.schema===manifest.schema&&data.product===id&&data.environment===projectEnvironmentId&&Array.isArray(data.entries),'unrecognized-index');
    for(const {sha256} of data.entries){
      check(/^[a-f0-9]{64}$/.test(sha256)&&hash(privateFile(join(directory,sha256+'.json'))??'')===sha256,'corrupt-previous-reference');
    }
  }
  if(mode!=='--plan'){
    for(const [i,row] of rows.entries()){
      const file=join(directory,manifest.entries[i].sha256+'.json');
      if(mode==='--write'&&privateFile(file)===null)writeFileSync(file,json(row),{mode:0o400,flag:'wx'});
      check(privateFile(file)===json(row),'missing-or-changed-reference');
    }
    if(mode==='--write'&&prior!==content){
      const tmp=join(directory,randomUUID()+'.tmp');
      writeFileSync(tmp,content,{mode:0o400,flag:'wx',flush:true});
      try{check(privateFile(current)===prior,'concurrent-index-update');renameSync(tmp,current)}
      catch(error){unlinkSync(tmp);throw error}
    }
    check(privateFile(current)===content,'stale-card-index');
  }
  return {product:id,cards:cards.length,index:hash(content),status:mode==='--plan'?'planned':'verified'};
}

// Search a single versioned DEV page directly. No database, archived files,
// untracked pages or external service participate in this local operation.
export function rankWiki(page,query){
  check(typeof query==='string'&&query.trim()&&query.length<=512,'invalid-wiki-query');
  const sections=page.split(/(?=^## )/m).map((text,i)=>({id:String(i),text:text.trim()}));
  return lexical.rankLexical(query,sections).slice(0,5).map(({document,score})=>({section:document.text,score}));
}
function searchWiki(product,query){
  const {storage,composition}=layout(root);
  const c=composition.components.find(row=>row.id===product);
  check(c,'unknown-wiki-product');
  const matrix=repositoryMatrix(root);
  verifyDispatchInputs(root,matrix);
  const {commit,branch}=matrix.find(row=>row.component===product&&row.stage==='dev');
  const file='.orbit/knowledge/wiki/index.md';
  const page=execFileSync('/usr/bin/git',['show',commit+':'+file],{
    cwd:join(storage,c.repository+'.git'),encoding:'utf8',maxBuffer:131072,timeout:5000,
    env:{PATH:'/usr/bin:/bin',GIT_NO_LAZY_FETCH:'1',GIT_NO_REPLACE_OBJECTS:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1'}
  });
  return {product,branch,commit,file,sha256:hash(page),results:rankWiki(page,query)};
}
async function main(mode){
  verifyInitialComposition(root);
  const {composition}=layout(root),before=repositoryMatrix(root);
  const runtime=JSON.parse(readFileSync(join(root,'orbit.workspace.json'))).runtimes.find(r=>r.id==='prod');
  const env=runtimeEnvironment(root,runtime),url=new URL(env.DATABASE_URL);
  check(env.NODE_ENV==='development'&&env.ORBIT_ENV==='development'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&!url.searchParams.size,'local-workspace-only');
  const db=new (require('pg').Client)({connectionString:env.DATABASE_URL,connectionTimeoutMillis:4000,statement_timeout:6000});
  let rows;
  try{
    await db.connect();
    await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    rows=(await db.query(`SELECT b.project_environment_id AS environment,i.code,c.card_revision AS revision,
        f.revision::int AS development
      FROM boards b JOIN lists l ON l.board_id=b.id JOIN cards c ON c.list_id=l.id
      LEFT JOIN workspace_identities i ON i.kind='CARD' AND i.entity_key=c.id::text
      LEFT JOIN card_facets f ON f.card_id=c.id AND f.facet='development'
      WHERE b.closed_at IS NULL AND NOT b.is_inbox AND NOT b.is_collection
        AND l.archived_at IS NULL AND c.archived_at IS NULL`)).rows;
    await db.query('ROLLBACK');
  }finally{await db.end()}
  const grouped=partitionCards(composition.components,rows);
  const apply=operation=>composition.components.map(c=>publishCards(join(root,c.devCheckout,'.orbit/cards'),c,grouped.get(c.id),operation));
  if(mode==='--write')apply('--plan');
  check(isDeepStrictEqual(before,repositoryMatrix(root)),'changed-dev-references');
  return apply(mode);
}
if(process.argv[1]===import.meta.filename){
  const [, ,mode,product,query]=process.argv;
  const wiki=mode==='--wiki';
  check(wiki?process.argv.length===5:process.argv.length<=3,'use --plan, --write, --verify or --wiki <product> <query>');
  console.log(JSON.stringify(wiki?searchWiki(product,query):await main(mode??'--plan'),null,2));
}
