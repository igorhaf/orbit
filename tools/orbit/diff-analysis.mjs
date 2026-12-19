import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { safePath } from './shared.mjs';
import { predicateProfile, comparePredicateProfiles } from './predicate-diff.mjs';

// Keep private ASTs out of the exported summaries and defer interpretation until a symbol changes.
const predicateSources = new WeakMap();

const hash = value => createHash('sha256').update(value).digest('hex');
const code = /\.[cm]?[jt]sx?$/i;
const sensitive = /(?:^|\/)(?:\.git|node_modules|\.next[^/]*|dist|data|backups?|sessions?|\.env(?:\.[^/]*)?|\.orbit\/(?:local|cache|sessions)|credentials?|secrets?)(?:\/|$)|\.(?:pem|key|p12|pfx|enc)$/i;
const documentation = /(?:\.md$|^Data Doc\/|^docs\/)/i;
const maxFile = 2_000_000;
const maxBytes = 64_000_000;
const semanticCaseBudget = 250_000;
const safeSymbol = value => typeof value === 'string' && /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(value) ? value : '<computed>';

function git(root, args, input) {
  return execFileSync('git', args, { cwd: root, input, maxBuffer: maxBytes + 16_000_000, stdio: ['pipe','pipe','ignore'],
    env: { ...Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith('GIT_'))), GIT_OPTIONAL_LOCKS:'0', GIT_CONFIG_NOSYSTEM:'1', GIT_CONFIG_GLOBAL:'/dev/null' } });
}

function baselineBlobs(root, commit) {
  const entries = new Map();
  for (const line of git(root,['ls-tree','-r','-l','-z',commit]).toString('utf8').split('\0').filter(Boolean)) {
    const tab=line.indexOf('\t'), metadata=line.slice(0,tab).trim().split(/\s+/);
    if(tab<0||metadata.length!==4)continue;
    entries.set(line.slice(tab+1), {mode:metadata[0],type:metadata[1],id:metadata[2],size:Number(metadata[3])});
  }
  return entries;
}

function readBlobs(root, entries) {
  if (!entries.length) return new Map();
  const bytes = git(root,['cat-file','--batch'],entries.map(item=>item.id).join('\n')+'\n');
  const result = new Map(); let offset = 0;
  for (const entry of entries) {
    const end = bytes.indexOf(10,offset); if(end<0) throw new Error('Incomplete Git blob header.');
    const [id,type,size] = bytes.subarray(offset,end).toString('utf8').split(' ');
    offset=end+1;
    if(id!==entry.id||type!=='blob'||Number(size)!==entry.size||bytes[offset+entry.size]!==10)throw new Error('Git blob does not match its baseline inventory.');
    result.set(id,bytes.subarray(offset,offset+entry.size)); offset+=entry.size+1;
  }
  return result;
}

const behaviorCategories=['conditions','returns','errors','calls','assignments','asyncControl'];
/** Identify ordered, observable AST constructs whose interpretation merits review.
 * Only hashes of the constructs are retained; no literal or expression is emitted. */
function behaviorNodes(ts,node,print){
  const result=Object.fromEntries(behaviorCategories.map(category=>[category,[]]));
  const add=(category,element)=>result[category].push(hash(print(element)));
  const visit=current=>{
    if(ts.isIfStatement(current)||ts.isConditionalExpression(current)||ts.isWhileStatement(current)||ts.isDoStatement(current)||ts.isSwitchStatement(current))add('conditions',current.expression??current.condition);
    if(ts.isForStatement(current)&&current.condition)add('conditions',current.condition);
    if(ts.isCaseClause(current))add('conditions',current.expression);
    if(ts.isBinaryExpression(current)){
      const operator=current.operatorToken.kind;
      if([ts.SyntaxKind.AmpersandAmpersandToken,ts.SyntaxKind.BarBarToken,ts.SyntaxKind.QuestionQuestionToken,ts.SyntaxKind.LessThanToken,ts.SyntaxKind.LessThanEqualsToken,ts.SyntaxKind.GreaterThanToken,ts.SyntaxKind.GreaterThanEqualsToken,ts.SyntaxKind.EqualsEqualsToken,ts.SyntaxKind.EqualsEqualsEqualsToken,ts.SyntaxKind.ExclamationEqualsToken,ts.SyntaxKind.ExclamationEqualsEqualsToken,ts.SyntaxKind.InKeyword,ts.SyntaxKind.InstanceOfKeyword].includes(operator))add('conditions',current);
      if(operator>=ts.SyntaxKind.FirstAssignment&&operator<=ts.SyntaxKind.LastAssignment)add('assignments',current);
    }
    if(ts.isReturnStatement(current))add('returns',current);
    if(ts.isArrowFunction(current)&&!ts.isBlock(current.body))add('returns',current.body);
    if(ts.isThrowStatement(current)||ts.isCatchClause(current))add('errors',current);
    if(ts.isCallExpression(current)||ts.isNewExpression(current)||ts.isTaggedTemplateExpression(current))add('calls',current);
    if(ts.isVariableDeclaration(current)&&current.initializer)add('assignments',current);
    if(ts.isPrefixUnaryExpression(current)||ts.isPostfixUnaryExpression(current))if(current.operator===ts.SyntaxKind.PlusPlusToken||current.operator===ts.SyntaxKind.MinusMinusToken)add('assignments',current);
    if(ts.isAwaitExpression(current)||ts.isYieldExpression(current))add('asyncControl',current);
    ts.forEachChild(current,visit);
  };
  if(node)visit(node);
  return result;
}
function behaviorChanges(before,after){
  return behaviorCategories.flatMap(category=>{
    const a=before?.behavior[category]??{count:0,hash:hash('[]')},b=after?.behavior[category]??{count:0,hash:hash('[]')};
    return a.hash!==b.hash?[{category,beforeCount:a.count,afterCount:b.count}]:[];
  });
}

/** Summarize named declarations without emitting source text or literal values. */
export function sourceSymbols(ts, path, text) {
  const tree = ts.createSourceFile(path,text,ts.ScriptTarget.Latest,true);
  if (tree.parseDiagnostics.length) return null;
  const printer = ts.createPrinter({ removeComments:true });
  const print = node => node ? printer.printNode(ts.EmitHint.Unspecified,node,tree) : '';
  const prints = nodes => (nodes||[]).map(print);
  const has = (node,kind) => node.modifiers?.some(modifier=>modifier.kind===kind)===true;
  const exports = new Set(tree.statements.flatMap(node=>ts.isExportDeclaration(node)&&!node.moduleSpecifier&&node.exportClause&&ts.isNamedExports(node.exportClause)?node.exportClause.elements.map(item=>(item.propertyName||item.name).text):[]));
  const bindings = name => ts.isIdentifier(name)?[name.text]:name?.elements?name.elements.flatMap(element=>element.name?bindings(element.name):[]):[];
  const symbols = new Map();
  const endpoints=new Set(['Get','Post','Put','Patch','Delete','Head','Options','All','Sse','SubscribeMessage','EventPattern','MessagePattern']);
  const decorators=node=>ts.canHaveDecorators(node)?(ts.getDecorators(node)||[]).map(item=>{const expression=ts.isCallExpression(item.expression)?item.expression.expression:item.expression;return ts.isIdentifier(expression)?expression.text:ts.isPropertyAccessExpression(expression)?expression.name.text:null;}):[];
  function add(name,kind,node,exported,signature,implementation,implicitContract=false,contractSurface=exported?'module-export':null,behaviorNode) {
    const key=`${kind}:${name}`;
    const value=symbols.get(key)||{name,kind,exported:false,contractSurface:null,implicitContract:false,signatures:[],implementations:[],lines:[],endLines:[],predicateNodes:[],behavior:Object.fromEntries(behaviorCategories.map(category=>[category,[]]))};
    value.exported ||= exported;value.contractSurface ||= contractSurface;value.implicitContract ||= implicitContract;
    value.signatures.push(signature);value.implementations.push(implementation);const observed=behaviorNodes(ts,behaviorNode,print);for(const category of behaviorCategories)value.behavior[category].push(...observed[category]);value.lines.push(tree.getLineAndCharacterOfPosition(node.getStart(tree)).line+1);value.endLines.push(tree.getLineAndCharacterOfPosition(node.getEnd()).line+1);
    const candidate=ts.isVariableDeclaration(node)?node.initializer:node;
    if(candidate&&(ts.isFunctionDeclaration(candidate)||ts.isMethodDeclaration(candidate)||ts.isArrowFunction(candidate)||ts.isFunctionExpression(candidate))&&candidate.body)value.predicateNodes.push(candidate);
    symbols.set(key,value);
  }
  const signature = node => [prints(node.modifiers),prints(node.typeParameters),prints(node.parameters),print(node.type),print(node.questionToken),print(node.asteriskToken)];
  for (const node of tree.statements) {
    const name=node.name?.text??(has(node,ts.SyntaxKind.DefaultKeyword)?'default':undefined);
    const exported=has(node,ts.SyntaxKind.ExportKeyword)||exports.has(name);
    if(ts.isFunctionDeclaration(node)&&name){add(safeSymbol(name),'function',node,exported,signature(node),print(node.body),exported&&!node.type,undefined,node.body);continue;}
    if(ts.isClassDeclaration(node)&&name){
      const owner=safeSymbol(name),controller=decorators(node).includes('Controller');add(owner,'class',node,exported,[prints(node.modifiers),prints(node.typeParameters),prints(node.heritageClauses)],'',false,controller?'framework-endpoint':exported?'module-export':null);
      for(const member of node.members){
        const memberName=ts.isConstructorDeclaration(member)?'constructor':safeSymbol(member.name?.text);
        const visibility=exported&&!has(member,ts.SyntaxKind.PrivateKeyword)&&member.name?.kind!==ts.SyntaxKind.PrivateIdentifier;
        const endpoint=decorators(member).some(name=>endpoints.has(name));
        const kind=ts.SyntaxKind[member.kind],qualified=`${owner}.${has(member,ts.SyntaxKind.StaticKeyword)?'static.':''}${memberName}`;
        const body=member.body??member.initializer;
        add(qualified,kind,member,visibility,signature(member),body?print(body):print(member),endpoint||visibility&&!member.type&&!ts.isConstructorDeclaration(member),endpoint?'framework-endpoint':visibility?'module-export':null,body??undefined);
      }
      continue;
    }
    if(ts.isInterfaceDeclaration(node)||ts.isTypeAliasDeclaration(node)||ts.isEnumDeclaration(node)||ts.isModuleDeclaration(node)){
      add(safeSymbol(name),ts.SyntaxKind[node.kind],node,exported,print(node),'');continue;
    }
    if(ts.isVariableStatement(node)){
      for(const declaration of node.declarationList.declarations)for(const binding of bindings(declaration.name)){
        const visible=exported||exports.has(binding);add(safeSymbol(binding),'variable',declaration,visible,[prints(node.modifiers),node.declarationList.flags,print(declaration.name),print(declaration.type)],print(declaration.initializer),visible&&!declaration.type,undefined,declaration.initializer?declaration:undefined);
      }
      continue;
    }
    const reexport=ts.isExportDeclaration(node)||ts.isExportAssignment(node);
    add(reexport?'module.exports':ts.isImportDeclaration(node)?'module.imports':'module.statements','module',node,reexport,reexport?print(node):'',ts.isExportAssignment(node)?print(node.expression):reexport?'':print(node),false,undefined,ts.isExportAssignment(node)?node.expression:reexport?undefined:node);
  }
  return new Map([...symbols].map(([key,value])=>{
    const summary={name:value.name,kind:value.kind,exported:value.exported,contractSurface:value.contractSurface,implicitContract:value.implicitContract,signature:hash(JSON.stringify(value.signatures)),implementation:hash(JSON.stringify(value.implementations)),lines:value.lines,endLines:value.endLines,behavior:Object.fromEntries(behaviorCategories.map(category=>[category,{count:value.behavior[category].length,hash:hash(JSON.stringify(value.behavior[category]))}]))};
    if(value.predicateNodes.length===1)predicateSources.set(summary,()=>predicateProfile(ts,value.predicateNodes[0],tree,print));
    return [key,summary];
  }));
}

function diffSymbols(before,after,budget) {
  if(!before||!after)return null;
  const changes=[];
  for(const key of [...new Set([...before.keys(),...after.keys()])].sort()){
    const a=before.get(key),b=after.get(key),symbol=b||a;
    if(a&&b&&a.signature===b.signature&&a.implementation===b.implementation&&a.exported===b.exported&&a.contractSurface===b.contractSurface)continue;
    const signatureChanged=!a||!b||a.signature!==b.signature||a.exported!==b.exported||a.contractSurface!==b.contractSurface;
    const implementationChanged=!a||!b||a.implementation!==b.implementation;
    const behavior=implementationChanged?behaviorChanges(a,b):[];
    const semantic=implementationChanged?(a&&b?comparePredicateProfiles(predicateSources.get(a)?.(),predicateSources.get(b)?.(),budget):{status:'review_required',reason:'declaration-added-or-removed'}):undefined;
    changes.push({name:symbol.name,kind:symbol.kind,change:!a?'added':!b?'removed':'modified',exported:Boolean(a?.exported||b?.exported),signatureChanged,implementationChanged,
      contractSurface:b?.contractSurface??a?.contractSurface??null,contractChanged:Boolean(a?.contractSurface||b?.contractSurface)&&signatureChanged,contractRequiresReview:Boolean(a?.implicitContract||b?.implicitContract)&&implementationChanged,beforeLines:a?.lines??[],afterLines:b?.lines??[],beforeEndLines:a?.endLines??[],afterEndLines:b?.endLines??[],behavior,...(semantic?{semantic}:{}),behaviorStatus:implementationChanged?(behavior.length?'classified':'unclassified'):'unchanged'});
  }
  return changes;
}

function category(path) {
  if(documentation.test(path))return 'documentation';
  if(/(?:^|\/)sql\/migrations\/[^/]+\.sql$/i.test(path))return 'migration';
  if(code.test(path))return 'code';
  if(/\.(?:json|ya?ml|sql)$/i.test(path))return 'contract-or-configuration';
  return 'other';
}

/** Git HEAD/reference to current working-tree structural review. No file contents are returned. */
export function analyzeStructuralDiff(root, files, ts, reference='HEAD') {
  let commit,inventory;
  try{commit=git(root,['rev-parse','--verify','--end-of-options',`${reference}^{commit}`]).toString('utf8').trim();inventory=baselineBlobs(root,commit);}catch{return {schemaVersion:1,status:'unavailable',reason:'git-baseline-unavailable',files:[],summary:null};}
  const rows=[],selected=[],pending=[];let total=0;
  for(const path of files){
    const kind=category(path),entry=inventory.get(path);
    if(sensitive.test(path)){rows.push({path,kind,status:'unavailable',reason:'excluded-path'});continue;}
    if(kind==='documentation'||kind==='other'){rows.push({path,kind,status:'not-applicable'});continue;}
    try{
      const absolute=safePath(root,path);let stat;
      try{stat=lstatSync(absolute);}catch(error){if(error.code!=='ENOENT')throw error;}
      if(entry&&(entry.type!=='blob'||entry.mode==='120000')||stat&&(!stat.isFile()||stat.isSymbolicLink()))throw new Error('non-regular-source');
      if(!entry&&!stat){rows.push({path,kind,status:'unavailable',reason:'source-not-found'});continue;}
      const bytes=(entry?.size||0)+(stat?.size||0);
      if((entry?.size||0)>maxFile||(stat?.size||0)>maxFile||total+bytes>maxBytes){rows.push({path,kind,status:'unavailable',reason:'analysis-size-limit'});continue;}
      total+=bytes;if(entry)selected.push(entry);pending.push({path,kind,entry,after:stat?readFileSync(absolute):null});
    }catch{rows.push({path,kind,status:'unavailable',reason:'source-read-failed'});}
  }
  let blobs;
  try{blobs=readBlobs(root,[...new Map(selected.map(item=>[item.id,item])).values()]);}catch{return {schemaVersion:1,status:'unavailable',reason:'git-blob-read-failed',base:commit,files:rows,summary:null};}
  const parsedPairs=new Map(),budget={remaining:semanticCaseBudget};let reusedPairs=0;
  for(const {path,kind,entry,after} of pending){
    const before=entry?blobs.get(entry.id):null;
    const baselineHash=before?hash(before):null,currentHash=after?hash(after):null;
    const change=baselineHash===currentHash?'unchanged':!before?'added':!after?'removed':'modified';
    const row={path,kind,change,baselineHash,currentHash,status:'analyzed',symbols:[],risks:[]};
    if(change!=='unchanged'){
      if(kind==='code'){
        const pairKey=JSON.stringify([path.match(/\.[^.]+$/)?.[0],baselineHash,currentHash]);
        let symbols=parsedPairs.get(pairKey);
        if(parsedPairs.has(pairKey))reusedPairs++;
        else{symbols=diffSymbols(before?sourceSymbols(ts,path,before.toString('utf8')):new Map(),after?sourceSymbols(ts,path,after.toString('utf8')):new Map(),budget);parsedPairs.set(pairKey,symbols);}
        if(symbols===null){row.status='unavailable';row.reason='source-parse-failed';}
        else{row.symbols=symbols;if(symbols.some(s=>s.contractChanged||s.contractRequiresReview))row.risks.push('public-contract-review');if(symbols.some(s=>s.implementationChanged))row.risks.push('behavior-review');if(symbols.some(s=>s.behaviorStatus==='unclassified'))row.risks.push('behavior-unclassified');if(symbols.some(s=>s.semantic?.status==='review_required'))row.risks.push('semantic-review-required');}
      }else if(kind==='migration')row.risks.push(change==='added'?'migration-review':'applied-migration-ledger-review');
      else row.risks.push('configuration-contract-review');
    }
    rows.push(row);
  }
  rows.sort((a,b)=>a.path.localeCompare(b.path));const symbols=rows.flatMap(row=>row.symbols||[]);
  const summary={analyzedFiles:rows.filter(row=>row.status==='analyzed').length,unavailableFiles:rows.filter(row=>row.status==='unavailable').length,changedSymbols:symbols.length,contractChanges:symbols.filter(symbol=>symbol.contractChanged||symbol.contractRequiresReview).length,implementationChanges:symbols.filter(symbol=>symbol.implementationChanged).length,behavioralChanges:symbols.filter(symbol=>symbol.behaviorStatus==='classified').length,behaviorUnclassified:symbols.filter(symbol=>symbol.behaviorStatus==='unclassified').length,behaviorCategories:Object.fromEntries(behaviorCategories.map(category=>[category,symbols.filter(symbol=>symbol.behavior.some(change=>change.category===category)).length])),migrations:rows.filter(row=>row.kind==='migration'&&row.change&&row.change!=='unchanged').length};
  const semantic=symbols.filter(symbol=>symbol.semantic).map(symbol=>symbol.semantic),proved=semantic.filter(item=>item.status==='proved'),guards=semantic.flatMap(item=>item.guards??[]);
  const review=reviewPlan(rows);
  summary.semanticAnalysis={proved:proved.length,equivalent:proved.filter(item=>item.effect==='equivalent').length,expanded:proved.filter(item=>item.effect==='expanded').length,narrowed:proved.filter(item=>item.effect==='narrowed').length,mixed:proved.filter(item=>item.effect==='mixed').length,outputChanged:proved.filter(item=>item.effect==='output_changed').length,reviewRequired:semantic.length-proved.length,guardProofs:guards.length,partitionCases:[...proved,...guards].reduce((sum,item)=>sum+item.cases,0),evaluatedCases:semanticCaseBudget-budget.remaining,reviewGroups:review.groups,avoidedReviews:review.avoidedReviews,parsedPairs:parsedPairs.size,reusedPairs};
  return {schemaVersion:1,status:summary.unavailableFiles?'partial':'analyzed',base:commit,authority:'git-baseline-and-source-ast',files:rows,summary,semanticReview:review,limitations:['Primitive-domain proofs cover pure supported return expressions and independently identified guards; guard reachability and other function effects require review.','Partition counts are equivalence cells, not production traffic or estimates of impact frequency. Unavailable or unsupported implementations and non-code changes require domain-specific validation.','Contract and functional validation remain independent of a semantic proof.']};
}

/** Exact projected copies share one review entry. Every file and symbol remains in the full report. */
function reviewPlan(rows){
  const groups=new Map();let total=0;
  for(const row of rows)for(const symbol of row.symbols??[]){
    if(symbol.semantic?.status!=='review_required')continue;
    total++;
    const key=JSON.stringify([row.path.match(/\.[^.]+$/)?.[0],row.baselineHash,row.currentHash,symbol.kind,symbol.name]);
    const existing=groups.get(key);
    if(existing){existing.paths.push(row.path);continue;}
    groups.set(key,{paths:[row.path],symbol:symbol.name,kind:symbol.kind,reason:symbol.semantic.reason,behavior:symbol.behavior.map(change=>change.category),beforeLines:symbol.beforeLines,beforeEndLines:symbol.beforeEndLines,afterLines:symbol.afterLines,afterEndLines:symbol.afterEndLines,...(symbol.semantic.guards?{guardProofs:symbol.semantic.guards.length}:{})});
  }
  const entries=[...groups.values()].slice(0,24).map(entry=>({...entry,pathCount:entry.paths.length,paths:entry.paths.slice(0,5),beforeLines:entry.beforeLines.slice(0,5),beforeEndLines:entry.beforeEndLines.slice(0,5),afterLines:entry.afterLines.slice(0,5),afterEndLines:entry.afterEndLines.slice(0,5)}));
  return {groups:groups.size,reviewRequired:total,avoidedReviews:total-groups.size,entries,truncated:groups.size>entries.length};
}
