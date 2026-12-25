import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { safePath } from './shared.mjs';
import { predicateProfile, comparePredicateProfiles } from './predicate-diff.mjs';
import { observeModuleTargets, maxNamespaceMembers } from './diff-module-targets.mjs';

// Keep private ASTs out of the exported summaries and defer interpretation until a symbol changes.
const predicateSources = new WeakMap();
// Internal declaration fingerprints support matching without exposing source expressions.
const relocationFingerprints = new WeakMap();
const memberKinds = new Set(['MethodDeclaration','GetAccessor','SetAccessor']);
const bodyRelocationKinds = new Set(['function',...memberKinds]);
const relocatableKinds = new Set(['function','variable','InterfaceDeclaration','TypeAliasDeclaration','EnumDeclaration',...memberKinds]);
const relocationBindings = new WeakMap();
const bodyBearingDeclarations = new WeakSet();
const initializationSequences = new WeakMap();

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

const behaviorCategories=['conditions','returns','errors','calls','assignments','asyncControl','initializers','moduleBindings','dynamicAccess','receiverAccess'];
function runtimeModuleDependency(ts,node){
  if(!ts.isImportDeclaration(node)&&!ts.isExportDeclaration(node))return false;
  const clause=node.importClause;
  const bindings=clause?.namedBindings??node.exportClause;
  const typeOnly=node.isTypeOnly||clause?.isTypeOnly||
    (!clause?.name&&bindings?.elements?.length&&bindings.elements.every(item=>item.isTypeOnly));
  return Boolean(node.moduleSpecifier&&!typeOnly);
}
/** Identify ordered, observable AST constructs whose interpretation merits review.
 * Only hashes of the constructs are retained; no literal or expression is emitted. */
function behaviorNodes(ts,node,print,declaration){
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
    if(ts.isElementAccessExpression(current)||ts.isDeleteExpression(current)||ts.isSpreadElement(current)||ts.isSpreadAssignment(current))add('dynamicAccess',current);
    if(ts.isPropertyAccessExpression(current)){
      add('receiverAccess',current);
      if(current.questionDotToken)add('dynamicAccess',current);
    }
    if(ts.isCallExpression(current)&&(ts.isElementAccessExpression(current.expression)||current.questionDotToken||current.expression.kind===ts.SyntaxKind.ImportKeyword))add('dynamicAccess',current);
    if(current.kind===ts.SyntaxKind.ThisKeyword||current.kind===ts.SyntaxKind.SuperKeyword)add('receiverAccess',current.parent??current);
    if(ts.isCallExpression(current)&&(ts.isPropertyAccessExpression(current.expression)||ts.isElementAccessExpression(current.expression)))add('receiverAccess',current);
    if(ts.isVariableDeclaration(current)&&current.initializer)add('assignments',current);
    if(ts.isPrefixUnaryExpression(current)||ts.isPostfixUnaryExpression(current))if(current.operator===ts.SyntaxKind.PlusPlusToken||current.operator===ts.SyntaxKind.MinusMinusToken)add('assignments',current);
    if(ts.isAwaitExpression(current)||ts.isYieldExpression(current))add('asyncControl',current);
    ts.forEachChild(current,visit);
  };
  // Inspect runtime-bearing parts of the declaration separately. Walking the
  // whole class would double count methods and treat type annotations as effects.
  if(ts.isPropertyDeclaration(declaration)&&declaration.initializer)add('initializers',declaration.initializer);
  if(ts.isClassStaticBlockDeclaration(declaration))add('initializers',declaration.body);
  if(declaration.name&&ts.isComputedPropertyName(declaration.name)){
    add('initializers',declaration.name);
    visit(declaration.name.expression);
  }
  for(const decorator of ts.canHaveDecorators(declaration)?ts.getDecorators(declaration)??[]:[]){
    add('initializers',decorator);visit(decorator.expression);
  }
  if(ts.isClassDeclaration(declaration))for(const clause of declaration.heritageClauses??[]){
    if(clause.token!==ts.SyntaxKind.ExtendsKeyword)continue;
    for(const type of clause.types){add('initializers',type.expression);visit(type.expression);}
  }
  if(declaration.body && declaration.parameters){
    for(const [index,parameter] of declaration.parameters.entries()){
      if(ts.isParameterPropertyDeclaration(parameter,declaration))result.assignments.push(hash(JSON.stringify([index,print(parameter.name)])));
      if(parameter.initializer){
        result.initializers.push(hash(JSON.stringify([index,print(parameter.name),print(parameter.initializer)])));
        visit(parameter.initializer);
      }
    }
  }
  // Syntactic candidates only. Emission and module side effects depend on the build.
  if(runtimeModuleDependency(ts,declaration))add('moduleBindings',declaration);
  if(node)visit(node);
  return result;
}

/** Record evaluation order independently of symbol/body identity. Type-only
 * declarations and hoisted functions have no initializer in this observation.
 * Hash identifiers internally, including anonymous expressions, to avoid
 * surfacing source literals. The result is an ordering candidate for review. */
function initializationOrder(ts,tree,print){
  const sequences=new Map();
  const has=(node,kind)=>node.modifiers?.some(modifier=>modifier.kind===kind);
  const append=(scope,node,identity=print(node))=>{
    const entries=sequences.get(scope)??[];
    entries.push({identity:hash(identity),line:tree.getLineAndCharacterOfPosition(node.getStart(tree)).line+1});
    sequences.set(scope,entries);
  };
  for(const node of tree.statements){
    if(runtimeModuleDependency(ts,node)){
      append('module.dependencies',node);continue;
    }
    if(ts.isImportDeclaration(node)||ts.isExportDeclaration(node)||ts.isInterfaceDeclaration(node)||
      ts.isTypeAliasDeclaration(node)||ts.isFunctionDeclaration(node)||has(node,ts.SyntaxKind.DeclareKeyword))continue;
    if(ts.isVariableStatement(node)){
      for(const declaration of node.declarationList.declarations)append('module.initialization',declaration,'variable:'+print(declaration.name));
      continue;
    }
    if(ts.isClassDeclaration(node)){
      const owner=safeSymbol(node.name?.text??'default');
      append('module.initialization',node,'class:'+owner);
      for(const member of node.members){
        if(has(member,ts.SyntaxKind.DeclareKeyword)||has(member,ts.SyntaxKind.AbstractKeyword))continue;
        const isStatic=has(member,ts.SyntaxKind.StaticKeyword);
        if(ts.isClassStaticBlockDeclaration(member))append(owner+'.static.initialization',member);
        if(ts.isPropertyDeclaration(member))append(owner+(isStatic?'.static.initialization':'.instance.initialization'),member,'field:'+print(member.name));
        if(member.name&&ts.isComputedPropertyName(member.name))append(owner+'.definition',member.name);
        for(const decorator of ts.canHaveDecorators(member)?ts.getDecorators(member)??[]:[])append(owner+'.definition',decorator);
      }
      continue;
    }
    append('module.initialization',node,node.name?'declaration:'+print(node.name):print(node));
  }
  return sequences;
}

function orderChanges(before,after){
  const changes=[];
  for(const [scope,source] of initializationSequences.get(before)??[]){
    const destination=initializationSequences.get(after)?.get(scope);
    if(!destination)continue;
    const counts=entries=>{
      const result=new Map();
      for(const {identity} of entries)result.set(identity,(result.get(identity)??0)+1);
      return result;
    };
    const left=counts(source),right=counts(destination);
    const shared=new Map([...left].map(([key,n])=>[key,Math.min(n,right.get(key)??0)]));
    const common=entries=>{
      const remaining=new Map(shared);
      return entries.filter(({identity})=>{
        const n=remaining.get(identity)??0;
        if(!n)return false;
        remaining.set(identity,n-1);return true;
      });
    };
    const a=common(source),b=common(destination);
    if(a.length<2||a.every((entry,index)=>entry.identity===b[index].identity))continue;
    const beforeLines=a.slice(0,8).map(entry=>entry.line),afterLines=b.slice(0,8).map(entry=>entry.line);
    changes.push({name:scope,kind:'initialization-order',change:'modified',exported:false,
      signatureChanged:false,implementationChanged:true,contractSurface:null,contractChanged:false,contractRequiresReview:true,
      beforeLines,afterLines,beforeEndLines:beforeLines,afterEndLines:afterLines,
      behavior:[{category:'initializers',beforeCount:a.length,afterCount:b.length}],
      behaviorStatus:'classified',semantic:{status:'review_required',reason:'initialization-order-changed'}});
  }
  return changes;
}
function behaviorChanges(before,after){
  return behaviorCategories.flatMap(category=>{
    const a=before?.behavior[category]??{count:0,hash:hash('[]')},b=after?.behavior[category]??{count:0,hash:hash('[]')};
    return a.hash!==b.hash?[{category,beforeCount:a.count,afterCount:b.count}]:[];
  });
}

/** Resolve local import alias references without loading dependencies or executing
 * project code. A matching alias is evidence about lexical binding only. */
function moduleBindingInspector(ts,tree) {
  let checker,aliases;
  function initialize(){
    const options={noResolve:true,noLib:true,allowJs:true,target:ts.ScriptTarget.Latest};
    const host=ts.createCompilerHost(options);
    // The already parsed module is the entire program. No dependency reads.
    host.getSourceFile=name=>name===tree.fileName?tree:undefined;
    host.fileExists=name=>name===tree.fileName;
    host.readFile=name=>name===tree.fileName?tree.text:undefined;
    const program=ts.createProgram([tree.fileName],options,host);
    checker=program.getTypeChecker();aliases=new Map();
    const register=(name,imported,module,typeOnly,namespace=false)=>{
      const symbol=checker.getSymbolAtLocation(name);
      if(symbol)aliases.set(symbol,{local:name.text,foreign:JSON.stringify([module,imported,Boolean(typeOnly)]),relative:module.startsWith('.'),module,imported,namespace:namespace&&!typeOnly});
    };
    for(const statement of tree.statements){
      if(!ts.isImportDeclaration(statement)||!ts.isStringLiteralLike(statement.moduleSpecifier)||!statement.importClause)continue;
      const {importClause:clause,moduleSpecifier:{text:module}}=statement;
      if(clause.name)register(clause.name,'default',module,clause.isTypeOnly);
      const named=clause.namedBindings;
      if(named&&ts.isNamespaceImport(named))register(named.name,'*',module,clause.isTypeOnly,true);
      if(named&&ts.isNamedImports(named))for(const element of named.elements)register(element.name,(element.propertyName??element.name).text,module,clause.isTypeOnly||element.isTypeOnly);
    }
  }
  return nodes=>{
    if(!checker)initialize();
    const imports=new Map(),outside=new Set(); let receiver=false;
    const belongs=declaration=>nodes.some(node=>declaration.getSourceFile()===tree&&declaration.pos>=node.pos&&declaration.end<=node.end);
    const visit=node=>{
      if(node.kind===ts.SyntaxKind.ThisKeyword||node.kind===ts.SyntaxKind.SuperKeyword)receiver=true;
      if(ts.isIdentifier(node)){
        const parent=node.parent;
        const symbol=ts.isShorthandPropertyAssignment(parent)&&parent.name===node
          ?checker.getShorthandAssignmentValueSymbol(parent):checker.getSymbolAtLocation(node);
        const binding=aliases.get(symbol);
        if(binding?.namespace){
          // Keep one observation per alias. A dynamic access, escape or overflow
          // permanently invalidates this declaration, even after later static accesses.
          const member=ts.isPropertyAccessExpression(parent)&&parent.expression===node&&ts.isIdentifier(parent.name)
            ?parent.name.text
            :ts.isElementAccessExpression(parent)&&parent.expression===node&&ts.isStringLiteralLike(parent.argumentExpression)
              ?parent.argumentExpression.text:'*';
          const previous=imports.get(binding.local);
          if(previous?.imported!=='*'){
            const members=previous?.members??new Set();
            members.add(member);
            const namespaceReason=member==='*'
              ?ts.isElementAccessExpression(parent)&&parent.expression===node?'dynamic-member':'namespace-escape'
              :members.size>maxNamespaceMembers?'member-limit':null;
            imports.set(binding.local,member==='*'||members.size>maxNamespaceMembers
              ?{...binding,imported:'*',namespaceReason}:{...binding,imported:member,members});
          }
        }else if(binding)imports.set(binding.local,binding);
        else if(symbol?.declarations?.some(declaration=>!belongs(declaration)))outside.add(symbol);
      }
      ts.forEachChild(node,visit);
    };
    for(const node of nodes)visit(node);
    return {imports,outside:outside.size,receiver};
  };
}

function bindingComparison(source,destination){
  let before,after;
  try{before=source?.();after=destination?.();}catch{return {observation:{status:'unavailable',reason:'lexical-analysis-unavailable'}};}
  if(!before||!after)return {observation:{status:'unavailable',reason:'declaration-unavailable'}};
  const names=new Set([...before.imports.keys(),...after.imports.keys()]);
  let changed=0,relative=0;
  for(const name of names){
    const a=before.imports.get(name),b=after.imports.get(name);
    if(a?.foreign!==b?.foreign)changed++;
    if(a?.relative||b?.relative)relative++;
  }
  const namespaceReview=[];
  for(const [side,bindings] of [['source',before],['destination',after]]){
    const reasons=new Map();
    for(const binding of bindings.imports.values())if(binding.namespaceReason)reasons.set(binding.namespaceReason,(reasons.get(binding.namespaceReason)??0)+1);
    for(const [reason,count] of reasons)namespaceReview.push({side,reason,count});
  }
  return {before,after,observation:{status:'lexical-import-observed',sourceImports:before.imports.size,destinationImports:after.imports.size,changedImportBindings:changed,relativeImportBindings:relative,sourceOutsideDeclarations:before.outside,destinationOutsideDeclarations:after.outside,receiverAccess:before.receiver||after.receiver,...(namespaceReview.length?{namespaceReview}:{})}};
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
  const inspectBindings=moduleBindingInspector(ts,tree);
  const endpoints=new Set(['Get','Post','Put','Patch','Delete','Head','Options','All','Sse','SubscribeMessage','EventPattern','MessagePattern']);
  const decorators=node=>ts.canHaveDecorators(node)?(ts.getDecorators(node)||[]).map(item=>{const expression=ts.isCallExpression(item.expression)?item.expression.expression:item.expression;return ts.isIdentifier(expression)?expression.text:ts.isPropertyAccessExpression(expression)?expression.name.text:null;}):[];
  function add(name,kind,node,exported,signature,implementation,implicitContract=false,contractSurface=exported?'module-export':null,behaviorNode) {
    const key=`${kind}:${name}`;
    const value=symbols.get(key)||{name,kind,exported:false,contractSurface:null,implicitContract:false,signatures:[],implementations:[],lines:[],endLines:[],predicateNodes:[],declarations:[],behavior:Object.fromEntries(behaviorCategories.map(category=>[category,[]]))};
    value.exported ||= exported;value.contractSurface ||= contractSurface;value.implicitContract ||= implicitContract;
    value.signatures.push(signature);value.implementations.push(implementation);value.declarations.push(node);const observed=behaviorNodes(ts,behaviorNode,print,node);for(const category of behaviorCategories)value.behavior[category].push(...observed[category]);value.lines.push(tree.getLineAndCharacterOfPosition(node.getStart(tree)).line+1);value.endLines.push(tree.getLineAndCharacterOfPosition(node.getEnd()).line+1);
    const candidate=ts.isVariableDeclaration(node)?node.initializer:node;
    if(candidate&&(ts.isFunctionDeclaration(candidate)||ts.isMethodDeclaration(candidate)||ts.isArrowFunction(candidate)||ts.isFunctionExpression(candidate))&&candidate.body)value.predicateNodes.push(candidate);
    symbols.set(key,value);
  }
  const signature = node => [prints(node.modifiers),prints(node.typeParameters),prints(node.parameters),print(node.type),print(node.questionToken),print(node.asteriskToken),node.name&&ts.isComputedPropertyName(node.name)?print(node.name):''];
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
  const result=new Map([...symbols].map(([key,value])=>{
    const summary={name:value.name,kind:value.kind,exported:value.exported,contractSurface:value.contractSurface,implicitContract:value.implicitContract,signature:hash(JSON.stringify(value.signatures)),implementation:hash(JSON.stringify(value.implementations)),lines:value.lines,endLines:value.endLines,behavior:Object.fromEntries(behaviorCategories.map(category=>[category,{count:value.behavior[category].length,hash:hash(JSON.stringify(value.behavior[category]))}]))};
    if(value.predicateNodes.length===1)predicateSources.set(summary,()=>predicateProfile(ts,value.predicateNodes[0],tree,print));
    if(relocatableKinds.has(value.kind)){
      relocationBindings.set(summary,()=>inspectBindings(value.declarations));
      if(bodyRelocationKinds.has(value.kind)&&value.declarations.some(node=>node.body))bodyBearingDeclarations.add(summary);
    }
    return [key,summary];
  }));
  initializationSequences.set(result,initializationOrder(ts,tree,print));
  return result;
}

function diffSymbols(before,after,budget) {
  if(!before||!after)return null;
  const changes=[];
  for(const key of [...new Set([...before.keys(),...after.keys()])].sort()){
    const a=before.get(key),b=after.get(key),symbol=b||a;
    if(a&&b&&a.signature===b.signature&&a.implementation===b.implementation&&a.exported===b.exported&&a.contractSurface===b.contractSurface)continue;
    const signatureChanged=!a||!b||a.signature!==b.signature||a.exported!==b.exported||a.contractSurface!==b.contractSurface;
    const implementationChanged=!a||!b||a.implementation!==b.implementation;
    const behavior=behaviorChanges(a,b);
    let semantic=implementationChanged?(a&&b?comparePredicateProfiles(predicateSources.get(a)?.(),predicateSources.get(b)?.(),budget):{status:'review_required',reason:'declaration-added-or-removed'}):undefined;
    // A default, decorator, type or modifier change can alter a declaration even
    // when its body is byte-identical. Keep that review independent of a bounded
    // primitive return proof from the implementation.
    if(signatureChanged&&a&&b&&(!semantic||semantic.status==='proved'))semantic={status:'review_required',reason:'declaration-signature-changed',...(semantic?{bodyProof:semantic}:{})};
    const contractSurface=b?.contractSurface??a?.contractSurface??null;
    const effectReview=behavior.filter(item=>['initializers','dynamicAccess','receiverAccess','moduleBindings'].includes(item.category)).map(item=>item.category);
    const runtimeContractReview=Boolean(contractSurface&&(implementationChanged||effectReview.length)&&semantic?.effect!=='equivalent');
    const change={name:symbol.name,kind:symbol.kind,change:!a?'added':!b?'removed':'modified',exported:Boolean(a?.exported||b?.exported),signatureChanged,implementationChanged,
      contractSurface,contractChanged:Boolean(a?.contractSurface||b?.contractSurface)&&signatureChanged,contractRequiresReview:runtimeContractReview||Boolean(a?.implicitContract||b?.implicitContract)&&implementationChanged,beforeLines:a?.lines??[],afterLines:b?.lines??[],beforeEndLines:a?.endLines??[],afterEndLines:b?.endLines??[],behavior,...(effectReview.length?{effectReview}:{}),...(semantic?{semantic}:{}),behaviorStatus:behavior.length?'classified':implementationChanged?'unclassified':'unchanged'};
    if ((!a || !b) && relocatableKinds.has(symbol.kind) && !symbol.name.split('.').some(part=>part==='<computed>'||part==='default')) {
      const member=memberKinds.has(symbol.kind),parts=symbol.name.split('.');
      const hasBody=bodyBearingDeclarations.has(symbol);
      relocationFingerprints.set(change,{exact:JSON.stringify([symbol.kind,symbol.name,symbol.signature,symbol.implementation,symbol.exported,symbol.contractSurface]),
        body:hasBody?JSON.stringify([symbol.kind,symbol.name,symbol.implementation]):null,
        receiver:hasBody&&member?JSON.stringify([symbol.kind,parts.slice(1).join('.'),symbol.implementation]):null,
        signature:symbol.signature,exported:symbol.exported,contractSurface:symbol.contractSurface,bindings:relocationBindings.get(symbol)});
    }
    changes.push(change);
  }
  return [...changes,...orderChanges(before,after)];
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
        else{row.symbols=symbols;if(symbols.some(s=>s.contractChanged||s.contractRequiresReview))row.risks.push('public-contract-review');if(symbols.some(s=>s.implementationChanged||s.behavior.length))row.risks.push('behavior-review');if(symbols.some(s=>s.behaviorStatus==='unclassified'))row.risks.push('behavior-unclassified');if(symbols.some(s=>s.semantic?.status==='review_required'))row.risks.push('semantic-review-required');}
      }else if(kind==='migration')row.risks.push(change==='added'?'migration-review':'applied-migration-ledger-review');
      else row.risks.push('configuration-contract-review');
    }
    rows.push(row);
  }
  rows.sort((a,b)=>a.path.localeCompare(b.path));const symbols=rows.flatMap(row=>row.symbols||[]);
  const summary={analyzedFiles:rows.filter(row=>row.status==='analyzed').length,unavailableFiles:rows.filter(row=>row.status==='unavailable').length,changedSymbols:symbols.length,contractChanges:symbols.filter(symbol=>symbol.contractChanged||symbol.contractRequiresReview).length,implementationChanges:symbols.filter(symbol=>symbol.implementationChanged).length,behavioralChanges:symbols.filter(symbol=>symbol.behaviorStatus==='classified').length,behaviorUnclassified:symbols.filter(symbol=>symbol.behaviorStatus==='unclassified').length,behaviorCategories:Object.fromEntries(behaviorCategories.map(category=>[category,symbols.filter(symbol=>symbol.behavior.some(change=>change.category===category)).length])),migrations:rows.filter(row=>row.kind==='migration'&&row.change&&row.change!=='unchanged').length};
  const semantic=symbols.filter(symbol=>symbol.semantic).map(symbol=>symbol.semantic),proved=semantic.filter(item=>item.status==='proved'),guards=semantic.flatMap(item=>item.guards??[]),bodyProofs=semantic.flatMap(item=>item.bodyProof?[item.bodyProof]:[]);
  const review=reviewPlan(rows,root,inventory,ts);
  summary.semanticAnalysis={proved:proved.length,equivalent:proved.filter(item=>item.effect==='equivalent').length,expanded:proved.filter(item=>item.effect==='expanded').length,narrowed:proved.filter(item=>item.effect==='narrowed').length,mixed:proved.filter(item=>item.effect==='mixed').length,outputChanged:proved.filter(item=>item.effect==='output_changed').length,reviewRequired:semantic.length-proved.length,guardProofs:guards.length,scopedBodyProofs:bodyProofs.length,signatureOnlyReviews:symbols.filter(symbol=>symbol.signatureChanged&&!symbol.implementationChanged&&symbol.semantic?.status==='review_required').length,signatureReviewRequired:semantic.filter(item=>item.reason==='declaration-signature-changed').length,partitionCases:[...proved,...guards,...bodyProofs].reduce((sum,item)=>sum+item.cases,0),evaluatedCases:semanticCaseBudget-budget.remaining,reviewGroups:review.groups,avoidedReviews:review.avoidedReviews,relocationGroups:review.relocationGroups,relocationReviewSites:review.relocationReviewSites,relocationBasis:review.relocationBasis,bindingCandidatesObserved:review.bindingCandidatesObserved,moduleTargets:review.moduleTargets,parsedPairs:parsedPairs.size,reusedPairs};
  return {schemaVersion:1,status:summary.unavailableFiles?'partial':'analyzed',base:commit,authority:'git-baseline-and-source-ast',files:rows,summary,semanticReview:review,limitations:['Primitive-domain proofs cover pure supported return expressions and independently identified guards; a changed declaration signature remains under review even when its return body is proved. Guard reachability and other function effects require review.','Partition counts are equivalence cells, not production traffic or estimates of impact frequency. Unavailable or unsupported implementations and non-code changes require domain-specific validation.','Relocation candidates correlate exact declarations or unique named bodies, including class members. Lexical import aliases are inspected in isolated syntax modules for up to 24 detailed candidates; bounded target files are compared across actual baseline and destination sites without executing imports. A restricted TypeScript resolver observes configured aliases and package self references; unsupported project configuration, external packages and unsafe paths require review. Named bindings through relative export lists, imported aliases and wildcard barrels share eight hops per site. Static namespace accesses share the bounded member and hop budgets. Dynamic access, namespace escapes, conflicting origins and exhausted budgets require review. Ordered module dependencies and module/class initializers are compared independently of declaration identity, as source observations; dynamic accesses, receivers and runtime contract changes also retain explicit review. Direct export declarations and content identity do not prove runtime resolution, initialization, receivers, callers or contracts. Candidates never count as semantic proofs.','Contract and functional validation remain independent of a semantic proof.']};
}

/** Exact projected copies share one review entry. Unambiguous matching declarations
 * moved between observed modules share a review, with both endpoints retained. */
function reviewPlan(rows,root,inventory,ts){
  const groups=new Map();let total=0;
  for(const row of rows)for(const symbol of row.symbols??[]){
    if(symbol.semantic?.status!=='review_required')continue;
    total++;
    const extension=row.path.match(/\.[^.]+$/)?.[0];
    const key=JSON.stringify([extension,row.baselineHash,row.currentHash,symbol.kind,symbol.name]);
    const existing=groups.get(key);
    if(existing){existing.entry.paths.push(row.path);continue;}
    const fingerprint=relocationFingerprints.get(symbol);
    groups.set(key,{symbol,extension,fingerprint,
      entry:{paths:[row.path],symbol:symbol.name,kind:symbol.kind,reason:symbol.semantic.reason,behavior:symbol.behavior.map(change=>change.category),...(symbol.effectReview?.length?{effectReview:symbol.effectReview}:{}),beforeLines:symbol.beforeLines,beforeEndLines:symbol.beforeEndLines,afterLines:symbol.afterLines,afterEndLines:symbol.afterEndLines,...(symbol.semantic.guards?{guardProofs:symbol.semantic.guards.length}:{}),...(symbol.semantic.bodyProof?{bodyProof:symbol.semantic.bodyProof}:{})}});
  }
  let relocationGroups=0,relocationReviewSites=0;
  const relocationBasis={'exact-named-declaration':0,'exact-member-declaration':0,'identical-named-body':0,'identical-member-body':0};
  const consumed=new Set();
  // Strongest evidence first; never match an ambiguous bucket. Exact projected
  // copies remain grouped before comparing source and destination declarations.
  for(const [field,basis] of [['exact','exact-named-declaration'],['body','identical-named-body'],['receiver','identical-member-body']]){
    const candidates=new Map();
    for(const [key,group] of groups){
      if(consumed.has(key)||!group.fingerprint?.[field])continue;
      const matchKey=JSON.stringify([group.extension,group.fingerprint[field]]);
      const sides=candidates.get(matchKey)??{removed:[],added:[]};
      sides[group.symbol.change].push(key);candidates.set(matchKey,sides);
    }
    for(const {removed,added} of candidates.values()){
      if(removed.length!==1||added.length!==1)continue;
      const source=groups.get(removed[0]),destination=groups.get(added[0]);
      const from=source.entry,to=destination.entry;
      if(from.symbol===to.symbol&&from.paths.some(path=>to.paths.includes(path)))continue;
      if(field==='receiver'&&from.symbol===to.symbol)continue;
      const before=source.fingerprint,after=destination.fingerprint;
      const id=hash(JSON.stringify([from.symbol,to.symbol,from.kind,from.paths,to.paths]));
      const observedBasis=field==='exact'&&memberKinds.has(source.symbol.kind)?'exact-member-declaration':basis;
      const relocation={id,basis:observedBasis,status:'candidate',requiresBindingReview:true,
        signatureChanged:before.signature!==after.signature||before.exported!==after.exported||before.contractSurface!==after.contractSurface,
        receiverChanged:field==='receiver',
        source:{symbol:from.symbol,paths:from.paths,lines:from.beforeLines,endLines:from.beforeEndLines},
        destination:{symbol:to.symbol,paths:to.paths,lines:to.afterLines,endLines:to.afterEndLines}};
      source.symbol.relocation={id,role:'source'};
      destination.symbol.relocation={id,role:'destination'};
      source.entry={...from,paths:[...new Set([...from.paths,...to.paths])],reason:'relocation-context-review',behavior:[...new Set([...from.behavior,...to.behavior])],afterLines:to.afterLines,afterEndLines:to.afterEndLines,relocation};
      source.bindingInspection=()=>bindingComparison(before.bindings,after.bindings);
      groups.delete(added[0]);consumed.add(removed[0]);
      relocationBasis[observedBasis]++;relocationGroups++;relocationReviewSites+=from.paths.length+to.paths.length;
    }
  }
  const boundSide=side=>({...side,pathCount:side.paths.length,paths:side.paths.slice(0,5),lines:side.lines.slice(0,5),endLines:side.endLines.slice(0,5)});
  const reviews=[...groups.values()];
  // Sample the distinct review needs in rotation so a large relocation batch
  // does not hide new signatures or unrelated behavioral changes.
  const categories=[[],[],[],[]];
  for(const group of reviews){
    const {relocation,reason}=group.entry;
    const index=relocation&&(relocation.receiverChanged||relocation.signatureChanged)?0:reason==='declaration-signature-changed'?1:relocation?2:3;
    categories[index].push(group);
  }
  const ordered=[];
  for(let index=0;ordered.length<24&&categories.some(rows=>index<rows.length);index++)for(const rows of categories)if(index<rows.length&&ordered.length<24)ordered.push(rows[index]);
  // Only the bounded detailed entries are sent to the reviewer. Inspect lexical
  // bindings on demand for those entries (at most 48 modules, with AST reuse).
  const details=ordered.slice(0,24).map(group=>({...group,bindings:group.entry.relocation?group.bindingInspection():null}));
  const targetGroups=details.filter(group=>group.entry.relocation&&group.bindings?.before).map(group=>({bindings:group.bindings,sourcePaths:group.entry.relocation.source.paths,destinationPaths:group.entry.relocation.destination.paths}));
  const {observations:targetObservations,analysis:targetAnalysis}=observeModuleTargets(root,inventory,entries=>readBlobs(root,entries),ts,targetGroups);
  let targetIndex=0;
  const entries=details.map(({entry,bindings})=>({...entry,pathCount:entry.paths.length,paths:entry.paths.slice(0,5),beforeLines:entry.beforeLines.slice(0,5),beforeEndLines:entry.beforeEndLines.slice(0,5),afterLines:entry.afterLines.slice(0,5),afterEndLines:entry.afterEndLines.slice(0,5),...(entry.relocation?{relocation:{...entry.relocation,bindingObservation:bindings.observation,...(bindings.before?{targetObservation:targetObservations[targetIndex++]}:{}),source:boundSide(entry.relocation.source),destination:boundSide(entry.relocation.destination)}}:{})}));
  const moduleTargets=Object.fromEntries(['relativeAliases','sourceSites','destinationSites','resolvedSites','ambiguousSites','unavailableSites','limitedSites','namedReexportSites','reexportCycleSites','reexportLimitedSites','changedOriginAliases','directExportSites','unconfirmedExportSites','identicalContentAliases','changedContentAliases','mixedContentAliases','unresolvedAliases','sameSpecifierChangedContentAliases'].map(name=>[name,targetObservations.reduce((sum,item)=>sum+item[name],0)]));
  return {groups:groups.size,reviewRequired:total,avoidedReviews:total-groups.size,relocationGroups,relocationReviewSites,relocationBasis,bindingCandidatesObserved:entries.filter(entry=>entry.relocation?.bindingObservation.status==='lexical-import-observed').length,moduleTargets:{...moduleTargets,...targetAnalysis},entries,truncated:groups.size>entries.length};
}

/** Compare exact Git trees without consulting the mutable checkout or invoking diff drivers. */
export function executionTreeDiff(git,baseline,tree,allowPath) {
  const entries=git('diff-tree','-r','--raw','--no-renames','--no-abbrev','--no-ext-diff','-z',baseline,tree)
    .split('\0');
  entries.pop();
  const changes=[];
  let excluded=0;
  for(let index=0;index<entries.length;index+=2){
    const [metadata,path]=entries.slice(index,index+2);
    const match=/^:(\d{6}) (\d{6}) ([0-9a-f]+) ([0-9a-f]+) ([ADMT])$/.exec(metadata);
    if(!match||!path)throw new Error('Invalid Git tree diff');
    if(sensitive.test(path)||!allowPath(path)){
      excluded++;
      continue;
    }
    const [,beforeMode,afterMode,before,after,status]=match;
    const category=path.startsWith('Data Doc/')||documentation.test(path)?'documentation':
      path.includes('/migrations/')?'migration':path.includes('/projections/')?'projection':
      /(?:test|spec)\.[cm]?[jt]sx?$/i.test(path)?'test':
      /\.(?:json|ya?ml|sql|toml)$/i.test(path)?'contract-or-configuration':code.test(path)?'code':'other';
    changes.push({path,category,status,before,after,beforeMode,afterMode});
  }
  return {changes,excluded,changed:changes.length+excluded>0};
}
