import {architectureProjection} from './host-sources.mjs';
import { impactDigest } from './impact-evidence.mjs';
import { inspectReleaseShared, safePath } from './shared.mjs';
import { dependencyCycleObservation, impactObservation, observationActor, observeArchitecture } from './architecture-observation.mjs';
import { analyzeStructuralDiff } from './diff-analysis.mjs';
import { auditDependencyCycles,responsibilityLayer,explicitTypeOnlyModule,forwardingSpecifiers,resolveForwardingRoles,previewResponsibilityRoles } from './dependency-cycles.mjs';
import { inspectDomainModelImpact } from './domain-model.mjs';
import {runtimeModuleDependencies,runtimeModuleCandidates} from './runtime-module-dependencies.mjs';
import { readFileSync, existsSync, readdirSync, statSync, lstatSync, realpathSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { resolve, relative, dirname, extname, join, sep } from 'node:path';
import { readProductContracts, checkProductContracts, productContractFile } from './product-contracts.mjs';
import { parser } from './source-parser.mjs';
import { boundaryReview, destination, valueInventory } from './architecture/value-gate.mjs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const UNKNOWN = Symbol('unresolved static expression');
const ORIGIN = Symbol('source');
const slash = value => value.split(sep).join('/');
const unique = values => [...new Set(values)];
const toolHash = createHash('sha256').update(readFileSync(new URL(import.meta.url)))
  .update(readFileSync(new URL('./product-contracts.mjs', import.meta.url)))
  .update(readFileSync(new URL('./source-parser.mjs', import.meta.url))).digest('hex');
const excluded = new Set(['node_modules', '.git', '.next', 'dist', 'data', 'backup', 'backups', '.cache', 'sessions']);

function walk(root, accept, output = []) {
  if (!existsSync(root)) return output;
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (excluded.has(entry.name) || entry.name.startsWith('.next') || entry.name === 'coverage' || entry.isSymbolicLink()) continue;
    const path = join(root, entry.name);
    if (entry.isDirectory()) walk(path, accept, output);
    else if (accept(path)) output.push(path);
  }
  return output;
}
// Resolve the same pinned compiler for declaration-level ownership hints.
export function architectureParser(root) {
  return parser(root);
}

function inside(root, path) {
  const result = relative(root, resolve(root, path));
  return result === '' || (!result.startsWith(`..${sep}`) && result !== '..' && !result.startsWith(sep));
}
function resolveImport(file, specifier, root, knownPaths) {
  let base;
  if (specifier.startsWith('.')) base = resolve(dirname(file), specifier);
  else if (specifier.startsWith('@/')) {
    const marker = `${sep}apps${sep}web${sep}`;
    const position = file.indexOf(marker);
    if (position >= 0) base = resolve(file.slice(0, position + marker.length), specifier.slice(2));
  }
  if (!base || !inside(root, base)) return null;
  const withoutJs = /\.[cm]?js$/.test(base) ? base.replace(/\.[cm]?js$/, '') : base;
  const candidates = unique([base, ...['.ts', '.tsx', '.mjs', '.js', '.json'].map(extension => withoutJs + extension), ...['index.ts', 'index.tsx', 'index.mjs', 'index.js'].map(name => join(base, name))]);
  for (const candidate of candidates) if (existsSync(candidate) && statSync(candidate).isFile() && inside(root,realpathSync(candidate))) return candidate;
  return candidates.find(candidate => knownPaths?.has(slash(relative(root,candidate)))) ?? null;
}

/** Record public declarations and literal Nest route decorators without running source. */
function publicDeclarations(ts,file,content){
  const source=ts.createSourceFile(file,content,ts.ScriptTarget.Latest,true);
  const declarations=[],literals=new Map();
  for(const statement of source.statements){
    if(ts.isVariableStatement(statement)&&(statement.declarationList.flags&ts.NodeFlags.Const)){
      for(const item of statement.declarationList.declarations){
        if(ts.isIdentifier(item.name)&&item.initializer&&ts.isStringLiteralLike(item.initializer))literals.set(item.name.text,item.initializer.text);
      }
    }
  }
  const add=(node,kind,name,extra={})=>declarations.push({
    kind,name,line:source.getLineAndCharacterOfPosition(node.getStart(source)).line+1,...extra,
  });
  const decorator=(node,names)=>ts.canHaveDecorators(node)?(ts.getDecorators(node)||[]).flatMap(item=>{
    const expression=item.expression;
    if(!ts.isCallExpression(expression)||!ts.isIdentifier(expression.expression)||!names.includes(expression.expression.text))return [];
    const value=expression.arguments[0];
    return [{name:expression.expression.text,path:value===undefined?'':ts.isStringLiteralLike(value)?value.text:ts.isIdentifier(value)?literals.get(value.text)??null:null}];
  }):[];
  const methods=['Get','Post','Put','Patch','Delete','Options','Head','All','Sse'];
  for(const statement of source.statements){
    const exported=ts.canHaveModifiers(statement)&&(ts.getModifiers(statement)||[]).some(item=>item.kind===ts.SyntaxKind.ExportKeyword);
    if(exported){
      const kind=ts.isInterfaceDeclaration(statement)?'interface':ts.isTypeAliasDeclaration(statement)?'type':
        ts.isClassDeclaration(statement)?'class':ts.isFunctionDeclaration(statement)?'function':ts.isEnumDeclaration(statement)?'enum':null;
      if(kind)add(statement,kind,statement.name?.text||'default');
      if(ts.isVariableStatement(statement))for(const declaration of statement.declarationList.declarations){
        if(ts.isIdentifier(declaration.name))add(declaration,'variable',declaration.name.text);
      }
    }
    if(ts.isExportDeclaration(statement)){
      if(statement.exportClause&&ts.isNamedExports(statement.exportClause)){
        for(const item of statement.exportClause.elements)add(item,'reexport',item.name.text);
      } else if(statement.moduleSpecifier&&ts.isStringLiteralLike(statement.moduleSpecifier)){
        add(statement,'reexport-all','*',{specifier:statement.moduleSpecifier.text});
      }
    }
    if(ts.isExportAssignment(statement))add(statement,'default','default');
    if(ts.isClassDeclaration(statement)){
      const controller=decorator(statement,['Controller'])[0];
      if(!controller)continue;
      for(const member of statement.members){
        if(!ts.isMethodDeclaration(member))continue;
        for(const route of decorator(member,methods)){
          const path=controller.path===null||route.path===null?null:'/'+[controller.path,route.path].join('/').split('/').filter(Boolean).join('/');
          add(member,'route',member.name.getText(source),{method:route.name.toUpperCase(),path});
        }
      }
    }
  }
  return declarations;
}

function computedModuleCalls(ts,file,content){
  // Only inspect files with possible call syntax. Comments between the call
  // name and parentheses are allowed. Property calls are excluded by the AST.
  if(!/\b(?:import|require)(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n]*(?:\n|$))*\(/.test(content))return [];
  const source=ts.createSourceFile(file,content,ts.ScriptTarget.Latest,true),sites=[];
  function visit(node){
    if(ts.isCallExpression(node)&&node.arguments.length){
      const expression=node.expression,argument=node.arguments[0];
      const kind=expression.kind===ts.SyntaxKind.ImportKeyword?'import':ts.isIdentifier(expression)&&expression.text==='require'?'require':null;
      if(kind&&!ts.isStringLiteralLike(argument)){
        const {line,character}=source.getLineAndCharacterOfPosition(node.getStart(source));
        const pathCall=kind==='require'&&ts.isCallExpression(argument)&&ts.isIdentifier(argument.expression)&&argument.expression.text==='safePath'?argument.arguments[1]:undefined;
        const reference=pathCall&&ts.isCallExpression(pathCall)&&ts.isIdentifier(pathCall.expression)&&pathCall.expression.text==='runtimeModulePath'?pathCall.arguments[0]:undefined;
        const declaredKey=reference&&ts.isStringLiteralLike(reference)&&runtimeModuleDependencies.some(item=>item.key===reference.text)?reference.text:undefined;
        sites.push({kind,line:line+1,column:character+1,...(declaredKey?{declaredKey}:{})});
      }
    }
    ts.forEachChild(node,visit);
  }
  visit(source);
  return sites;
}

function configuredModuleReview(root,config,sites,knownPaths=new Set(),projectRoot=root){
  return sites.map(site=>{
    const targets=site.declaredKey?runtimeModuleCandidates(site.from,site.declaredKey,config):null;
    if(!targets)return {...site,status:'review-required',candidates:[]};
    const scoped=unique(targets).filter(target=>inside(projectRoot,resolve(root,target))&&inside(root,target));
    const candidates=scoped.map(path=>{
      const absolute=resolve(root,path);
      const available=existsSync(absolute)&&statSync(absolute).isFile()&&inside(projectRoot,realpathSync(absolute));
      return {path,available,knownPath:!available&&knownPaths.has(path)};
    });
    return {...site,status:candidates.length===unique(targets).length&&candidates.length>0&&candidates.every(target=>target.available)?'configured':'review-required',candidates,outsideScope:unique(targets).length-candidates.length};
  });
}

function computedModuleSummary(sites, affected){
  const unresolvedAffectedSites = affected && sites.filter(site => site.status !== 'configured' && affected.has(site.from)).length;
  return {count:sites.length,...(affected ? {unresolvedAffectedSites} : {}),files:new Set(sites.map(site=>site.from)).size,configuredSites:sites.filter(site=>site.status==='configured').length,unresolvedSites:sites.filter(site=>site.status!=='configured').length};
}

/** Imports depend on source bytes, while path resolution depends on each copy.
 * Reuse parsing in the same observation across identical shared projections. */
function importScanner(root, knownPaths, collectDeclarations=false) {
  const ts=parser(root), parsed=new Map(),digests=new Map(),declarationCache=new Map(),declarationsByFile=new Map();
  const roleCache=new Map(),computedCache=new Map(),computedByFile=new Map();
  let files=0,reused=0;
  return {
    inspect(file){
      const content=readFileSync(file,'utf8'),digest=createHash('sha256').update(content).digest('hex');
      digests.set(file,digest);
      if(collectDeclarations===true||collectDeclarations===file){
        const key=digest+':'+extname(file);
        if(!declarationCache.has(key))declarationCache.set(key,publicDeclarations(ts,file,content));
        declarationsByFile.set(file,declarationCache.get(key));
      }

      let imports=parsed.get(digest);
      files++;
      if(imports===undefined){
        imports=unique(ts.preProcessFile(content,true,true).importedFiles.map(item=>item.fileName)).sort();
        parsed.set(digest,imports);
      }else reused++;
      const key=digest+':'+extname(file);
      if(!computedCache.has(key))computedCache.set(key,computedModuleCalls(ts,file,content));
      const sites=computedCache.get(key);
      if(sites.length)computedByFile.set(file,sites);
      return imports.map(specifier=>({specifier,to:resolveImport(file,specifier,root,knownPaths)}));
    },
    computedSites(){return [...computedByFile].flatMap(([file,sites])=>sites.map(site=>({from:slash(relative(root,file)),...site})));},
    digest(file){return digests.get(file);},
    moduleRole(file) {
      const digest = digests.get(file);
      if (!digest || !/\.[cm]?[jt]sx?$/.test(file)) return {};
      const key = digest + ':' + extname(file);
      if (!roleCache.has(key)) {
        const content = readFileSync(file, 'utf8');
        if (createHash('sha256').update(content).digest('hex') !== digest) {
          throw new Error(`Source changed during role inspection: ${slash(relative(root,file))}`);
        }
        // Inspect both roles in one parse. Keep only the facts across projections.
        const tree = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
        const typeOnly = explicitTypeOnlyModule(ts, file, content, tree);
        const forwarding = typeOnly ? null : forwardingSpecifiers(ts, file, content, tree);
        roleCache.set(key, {typeOnly, forwarding});
      }
      return roleCache.get(key);
    },
    declarations(file){return declarationsByFile.get(file)||[];},
    declarationCounts(){return {files:declarationsByFile.size,parsed:declarationCache.size};},
    fingerprint(){return createHash('sha256').update(JSON.stringify([...digests].map(([file,digest])=>[slash(relative(root,file)),digest]).sort(([a],[b])=>a.localeCompare(b)))).digest('hex');},
    counts(){return {files,parsed:parsed.size,reused};},
  };
}

/** A bounded TypeScript AST interpreter for metadata. It never evaluates source JavaScript. */
function scanner(root) {
  const ts = parser(root), modules = new Map();
  const load = (path, text) => {
    if (modules.has(path)) return modules.get(path);
    const source = ts.createSourceFile(path, text ?? readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
    const module = { path, source, declarations: new Map(), imports: new Map(), reexports: new Map() };
    modules.set(path, module);
    for (const statement of source.statements) {
      if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) if (ts.isIdentifier(declaration.name)) module.declarations.set(declaration.name.text, declaration.initializer);
      } else if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) && statement.name) module.declarations.set(statement.name.text, statement);
      else if (ts.isImportDeclaration(statement) && statement.importClause && ts.isStringLiteral(statement.moduleSpecifier)) {
        const target = resolveImport(path, statement.moduleSpecifier.text, root);
        const bindings = statement.importClause.namedBindings;
        if (target && bindings && ts.isNamedImports(bindings)) {
          for (const item of bindings.elements) module.imports.set(item.name.text, { target, name: item.propertyName?.text || item.name.text });
        }
      } else if (ts.isExportDeclaration(statement) && !statement.isTypeOnly && statement.exportClause && ts.isNamedExports(statement.exportClause)) {
        const target = statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)
          ? resolveImport(path, statement.moduleSpecifier.text, root) : !statement.moduleSpecifier ? path : null;
        if (target) for (const item of statement.exportClause.elements) {
          if (item.isTypeOnly) continue;
          const name=item.propertyName?.text || item.name.text;
          if(target!==path || name!==item.name.text)module.reexports.set(item.name.text,{target,name});
        }
      }
    }
    return module;
  };
  function evaluateBinding(name,module,scope,depth,stack){
    if(depth>45)return UNKNOWN;
    const key=`${module.path}:${name}`;
    if(stack.has(key))return UNKNOWN;
    stack.add(key);
    try{
      const imported=module.imports.get(name)||module.reexports.get(name);
      const value=imported
        ? evaluateBinding(imported.name,load(imported.target),{},depth+1,stack)
        : evaluate(module.declarations.get(name),module,scope,depth+1,stack);
      return value??UNKNOWN;
    }finally{stack.delete(key);}
  }
  function evaluate(node, module, scope = {}, depth = 0, stack = new Set()) {
    if (!node || depth > 45) return UNKNOWN;
    const next = (child, locals = scope) => evaluate(child, module, locals, depth + 1, stack);
    if (ts.isStringLiteralLike(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
    if (ts.isNumericLiteral(node)) return Number(node.text);
    if (ts.isRegularExpressionLiteral(node)) {
      const text = node.text;
      const lastSlash = text.lastIndexOf('/');
      return { source: text.slice(1, lastSlash), flags: text.slice(lastSlash + 1) };
    }
    if (node.kind === ts.SyntaxKind.ThisKeyword) return Object.hasOwn(scope, 'this') ? scope.this : UNKNOWN;
    if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (node.kind === ts.SyntaxKind.NullKeyword) return null;
    if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isNonNullExpression(node)) return next(node.expression);
    if (ts.isIdentifier(node)) {
      if (Object.hasOwn(scope, node.text)) return scope[node.text];
      if (node.text === 'undefined') return undefined;
      // DI factory parameters expose metadata through their declared class fields.
      let ancestor = node.parent;
      while (ancestor && ancestor !== module.source) {
        if (ancestor.parameters) {
          const parameter = ancestor.parameters.find(item => ts.isIdentifier(item.name) && item.name.text === node.text);
          if (parameter && parameter.type && ts.isTypeReferenceNode(parameter.type) && ts.isIdentifier(parameter.type.typeName)) return next(parameter.type.typeName);
        }
        ancestor = ancestor.parent;
      }
      return evaluateBinding(node.text,module,scope,depth,stack);
    }
    if (ts.isClassDeclaration(node)) {
      const instance = {};
      for (const member of node.members) if (ts.isPropertyDeclaration(member) && member.name?.text && member.initializer) instance[member.name.text] = evaluate(member.initializer, module, { ...scope, this: instance }, depth + 1, stack);
      return instance;
    }
    if (ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)) return { callable: node, module, scope };
    if (ts.isArrayLiteralExpression(node)) {
      const values = [];
      for (const element of node.elements) {
        const value = next(ts.isSpreadElement(element) ? element.expression : element);
        if (ts.isSpreadElement(element) && Array.isArray(value)) values.push(...value); else values.push(value);
      }
      return values;
    }
    if (ts.isObjectLiteralExpression(node)) {
      const object = {};
      Object.defineProperty(object, ORIGIN, { value: { path: slash(relative(root, module.path)), line: module.source.getLineAndCharacterOfPosition(node.getStart()).line + 1 } });
      for (const property of node.properties) {
        if (ts.isSpreadAssignment(property)) { const value = next(property.expression); if (value && typeof value === 'object' && value !== UNKNOWN) Object.assign(object, value); }
        else if (ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property)) {
          const name = property.name?.text;
          if (name) object[name] = next(ts.isShorthandPropertyAssignment(property) ? property.name : property.initializer);
        }
      }
      return object;
    }
    if (ts.isPropertyAccessExpression(node)) {
      const value = next(node.expression);
      return value && value !== UNKNOWN ? value[node.name.text] : UNKNOWN;
    }
    if (ts.isElementAccessExpression(node)) { const value = next(node.expression), key = next(node.argumentExpression); return value && value !== UNKNOWN && key !== UNKNOWN ? value[key] : UNKNOWN; }
    if (ts.isTypeOfExpression(node)) {
      const value = next(node.expression);
      return value === UNKNOWN ? UNKNOWN : typeof value;
    }
    if (ts.isTemplateExpression(node)) {
      let value = node.head.text;
      for (const span of node.templateSpans) { const item = next(span.expression); if (item === UNKNOWN) return UNKNOWN; value += String(item) + span.literal.text; }
      return value;
    }
    if (ts.isConditionalExpression(node)) { const condition = next(node.condition); return condition === UNKNOWN ? UNKNOWN : next(condition ? node.whenTrue : node.whenFalse); }
    if (ts.isBinaryExpression(node)) {
      const left = next(node.left), right = next(node.right);
      if (left === UNKNOWN || right === UNKNOWN) return UNKNOWN;
      switch (node.operatorToken.kind) {
        case ts.SyntaxKind.PlusToken: return left + right;
        case ts.SyntaxKind.EqualsEqualsEqualsToken: case ts.SyntaxKind.EqualsEqualsToken: return left === right;
        case ts.SyntaxKind.ExclamationEqualsEqualsToken: return left !== right;
        case ts.SyntaxKind.BarBarToken: return left || right;
        case ts.SyntaxKind.AmpersandAmpersandToken: return left && right;
        case ts.SyntaxKind.QuestionQuestionToken: return left ?? right;
        default: return UNKNOWN;
      }
    }
    if (ts.isPrefixUnaryExpression(node)) {
      const value = next(node.operand);
      if (value === UNKNOWN) return UNKNOWN;
      if (node.operator === ts.SyntaxKind.ExclamationToken) return !value;
      if (node.operator === ts.SyntaxKind.PlusToken) return +value;
      if (node.operator === ts.SyntaxKind.MinusToken) return -value;
      return UNKNOWN;
    }
    if (ts.isCallExpression(node)) {
      if (ts.isIdentifier(node.expression) && /^define(?:Plugin|Capability|Action|Contribution|CardLayout|CardType|BoardView)$/.test(node.expression.text)) return next(node.arguments[0]);
      if (ts.isIdentifier(node.expression) && node.expression.text === 'Boolean') {
        const value = next(node.arguments[0]);
        return value === UNKNOWN ? UNKNOWN : Boolean(value);
      }
      if (ts.isPropertyAccessExpression(node.expression)) {
        const receiver = next(node.expression.expression), method = node.expression.name.text;
        const objectMethod = node.expression.expression.getText(module.source) === 'Object';
        if (objectMethod && method === 'keys') {
          const value = next(node.arguments[0]);
          return value && value !== UNKNOWN && typeof value === 'object' ? Object.keys(value) : UNKNOWN;
        }
        if (objectMethod && method === 'entries') {
          const value = next(node.arguments[0]);
          return value && value !== UNKNOWN && typeof value === 'object' ? Object.entries(value) : UNKNOWN;
        }
        if (objectMethod && method === 'fromEntries') {
          const entries = next(node.arguments[0]);
          if (!Array.isArray(entries) || entries.some(entry => !Array.isArray(entry) || entry.length < 2 || entry[0] === UNKNOWN || entry[1] === UNKNOWN)) return UNKNOWN;
          return Object.fromEntries(entries);
        }
        if (typeof receiver === 'string' && ['startsWith', 'endsWith', 'includes'].includes(method)) {
          const argument = next(node.arguments[0]);
          return typeof argument === 'string' ? receiver[method](argument) : UNKNOWN;
        }
        if (typeof receiver === 'string' && method === 'repeat') {
          const count = next(node.arguments[0]);
          return Number.isInteger(count) && count >= 0 && count <= 100000 ? receiver.repeat(count) : UNKNOWN;
        }
        if (Array.isArray(receiver) && method === 'includes') {
          const value = next(node.arguments[0]);
          return value === UNKNOWN ? UNKNOWN : receiver.includes(value);
        }
        if (Array.isArray(receiver) && method === 'concat') {
          const values = node.arguments.map(argument => next(argument));
          return values.some(value => value === UNKNOWN) ? UNKNOWN : receiver.concat(...values);
        }
        if (Array.isArray(receiver) && ['map', 'flatMap', 'filter', 'find'].includes(method)) {
          const callback = next(node.arguments[0]);
          const values = receiver.map((value, index) => invoke(callback, [value, index], depth + 1, stack));
          if (method === 'map') return values;
          if (method === 'flatMap') return values.flat();
          if (method === 'find') return receiver.find((_, index) => values[index] === true) ?? UNKNOWN;
          return receiver.filter((_, index) => values[index] === true);
        }
        if (objectMethod && ['freeze', 'seal'].includes(method)) return next(node.arguments[0]);
        if (node.expression.expression.getText(module.source) === 'Array' && method === 'isArray') {
          const value = next(node.arguments[0]);
          return value === UNKNOWN ? UNKNOWN : Array.isArray(value);
        }
        if (node.expression.expression.getText(module.source) === 'Boolean') {
          const value = next(node.arguments[0]);
          return value === UNKNOWN ? UNKNOWN : Boolean(value);
        }
      }
      return invoke(next(node.expression), node.arguments.map(argument => next(argument)), depth + 1, stack);
    }
    return UNKNOWN;
  }
  function invoke(fn, args, depth, stack) {
    if (!fn?.callable || depth > 45) return UNKNOWN;
    const { callable, module } = fn, scope = { ...fn.scope };
    callable.parameters.forEach((parameter, index) => {
      const value = parameter.dotDotDotToken
        ? args.slice(index)
        : args[index] === undefined || args[index] === UNKNOWN
          ? evaluate(parameter.initializer, module, scope, depth + 1, stack)
          : args[index];
      if (ts.isIdentifier(parameter.name)) scope[parameter.name.text] = value;
      else if (ts.isArrayBindingPattern(parameter.name) && Array.isArray(value)) {
        parameter.name.elements.forEach((element, elementIndex) => {
          if (ts.isBindingElement(element) && ts.isIdentifier(element.name)) scope[element.name.text] = value[elementIndex] ?? UNKNOWN;
        });
      } else if (ts.isObjectBindingPattern(parameter.name) && value && typeof value === 'object' && value !== UNKNOWN) {
        parameter.name.elements.forEach(element => {
          if (ts.isBindingElement(element) && ts.isIdentifier(element.name)) {
            const key = element.propertyName?.text || element.name.text;
            scope[element.name.text] = Object.hasOwn(value, key) ? value[key] : UNKNOWN;
          }
        });
      }
    });
    const evaluateLocal = node => evaluate(node, module, scope, depth + 1, stack);
    if (!callable.body) return UNKNOWN;
    if (!ts.isBlock(callable.body)) return evaluateLocal(callable.body);
    for (const statement of callable.body.statements) {
      if (ts.isVariableStatement(statement)) for (const declaration of statement.declarationList.declarations) if (ts.isIdentifier(declaration.name)) scope[declaration.name.text] = evaluateLocal(declaration.initializer);
      if (ts.isReturnStatement(statement)) return evaluateLocal(statement.expression);
    }
    return UNKNOWN;
  }
  return { ts, load, evaluate, modules };
}

function serializable(value) {
  if (value === UNKNOWN || typeof value === 'function' || value?.callable) return undefined;
  if (Array.isArray(value)) return value.map(serializable).filter(item => item !== undefined);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serializable(item)]).filter(([, item]) => item !== undefined));
  return value;
}
function unresolvedPaths(value, path = '') {
  if (value === UNKNOWN) return [path];
  if (!value || typeof value !== 'object' || value.callable) return [];
  return Object.entries(value).flatMap(([key, item]) => unresolvedPaths(item, path ? `${path}.${key}` : key));
}
function pluginMetadata(value, fallback, symbol) {
  if (!value || typeof value.id !== 'string' || typeof value.version !== 'string') return null;
  const capabilities = serializable(value.capabilities) || [];
  const actions = serializable(value.actions) || [];
  const contributions = serializable(value.contributions) || {};
  const declaredPermissions = [];
  const collectPermissions = item => {
    if (!item || typeof item !== 'object') return;
    for (const [key, entry] of Object.entries(item)) {
      if (['schema', 'inputSchema', 'outputSchema', 'example'].includes(key)) continue;
      if (['permission', 'managePermission'].includes(key) && typeof entry === 'string') declaredPermissions.push(entry);
      else if (key === 'permissions' && Array.isArray(entry)) declaredPermissions.push(...entry.filter(value => typeof value === 'string'));
      else collectPermissions(entry);
    }
  };
  collectPermissions({ capabilities, actions, contributions, recordEvents: serializable(value.recordEvents) });
  const permissions = unique(declaredPermissions).sort();
  return {
    id: value.id, name: typeof value.name === 'string' ? value.name : value.id, version: value.version,
    parentPlugin: typeof value.parentPlugin === 'string' ? value.parentPlugin : undefined,
    dependencies: serializable(value.dependencies) || [], coreCompatibility: serializable(value.coreCompatibility),
    capabilities, permissions, actions, events: serializable(value.recordEvents?.events) || [],
    unresolvedContracts: unresolvedPaths({ dependencies: value.dependencies, coreCompatibility: value.coreCompatibility, capabilities: value.capabilities, actions: value.actions, contributions: value.contributions }),
    contributions, path: value[ORIGIN]?.path || fallback, line: value[ORIGIN]?.line, symbol,
  };
}
function semver(value) { return typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value) ? value.split('.').map(Number) : null; }
function compare(left, right) { for (let index = 0; index < 3; index++) if (left[index] !== right[index]) return left[index] - right[index]; return 0; }
export function diagnosePlugins(plugins, coreVersion) {
  const diagnostics = [], byId = new Map();
  for (const plugin of plugins) {
    for (const field of ['capabilities', 'actions', 'events']) {
      const ids = new Set();
      for (const item of plugin[field] || []) {
        const id = typeof item === 'string' ? item : field === 'events' ? item.type : item.id;
        if (!id || ids.has(id)) diagnostics.push({ severity: 'error', code: `invalid-or-duplicate-${field}`, plugin: plugin.id, id });
        ids.add(id);
      }
    }
    if (!Array.isArray(plugin.dependencies) || plugin.dependencies.some(dependency => typeof dependency !== 'string')) diagnostics.push({ severity: 'error', code: 'invalid-dependencies', plugin: plugin.id });
    if (byId.has(plugin.id)) diagnostics.push({ severity: 'error', code: 'duplicate-plugin', plugin: plugin.id, paths: [byId.get(plugin.id).path, plugin.path] });
    else byId.set(plugin.id, plugin);
    const compatibility = plugin.coreCompatibility || { minVersion: '1.0.0', maxExclusive: '2.0.0', pluginApiVersion: 1 };
    const core = semver(coreVersion?.version), min = semver(compatibility.minVersion), max = compatibility.maxExclusive ? semver(compatibility.maxExclusive) : null;
    if (!semver(plugin.version) || !min || (compatibility.maxExclusive && !max) || (min && max && compare(min, max) >= 0)) diagnostics.push({ severity: 'error', code: 'invalid-version', plugin: plugin.id });
    else if (core && (compare(core, min) < 0 || (max && compare(core, max) >= 0) || (compatibility.pluginApiVersion !== undefined && compatibility.pluginApiVersion !== coreVersion.pluginApiVersion))) diagnostics.push({ severity: 'error', code: 'incompatible-core', plugin: plugin.id, compatibility });
  }
  for (const plugin of plugins) {
    for (const dependency of Array.isArray(plugin.dependencies) ? plugin.dependencies : []) if (!byId.has(dependency)) diagnostics.push({ severity: 'error', code: 'missing-dependency', plugin: plugin.id, dependency });
    if (plugin.parentPlugin && !(Array.isArray(plugin.dependencies) ? plugin.dependencies : []).includes(plugin.parentPlugin)) diagnostics.push({ severity: 'error', code: 'parent-without-dependency', plugin: plugin.id, parentPlugin: plugin.parentPlugin });
  }
  const visited = new Set(), visiting = new Set(), cycles = new Set();
  function visit(id, path = []) {
    if (visiting.has(id)) { const cycle = [...path.slice(path.indexOf(id)), id]; const key = [...new Set(cycle)].sort().join(','); if (!cycles.has(key)) { cycles.add(key); diagnostics.push({ severity: 'error', code: 'dependency-cycle', plugins: cycle }); } return; }
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of Array.isArray(byId.get(id)?.dependencies) ? byId.get(id).dependencies : []) visit(dependency, [...path, id]);
    visiting.delete(id); visited.add(id);
  }
  for (const id of byId.keys()) visit(id);
  return diagnostics;
}

function metadataCache(root, runtime, sources, versionPath) {
  const directory = resolve(root, '.orbit/cache/catalog');
  const key = createHash('sha256').update(`${runtime.id}:${runtime.app}`).digest('hex').slice(0, 20);
  const path = join(directory, `${key}.json`);
  const hash = createHash('sha256').update(toolHash);
  for (const file of [...sources, ...(existsSync(versionPath) ? [versionPath] : [])].sort()) hash.update(relative(root, file)).update('\0').update(readFileSync(file)).update('\0');
  const fingerprint = hash.digest('hex');
  const hashFile = file => createHash('sha256').update(readFileSync(file)).digest('hex');
  const safeDirectory = () => [resolve(root, '.orbit'), resolve(root, '.orbit/cache'), directory].every(parent => !existsSync(parent) || !lstatSync(parent).isSymbolicLink());
  let cached;
  try {
    if (safeDirectory() && existsSync(path) && !lstatSync(path).isSymbolicLink() && statSync(path).size < 16 * 1024 * 1024) {
      const stored = JSON.parse(readFileSync(path, 'utf8'));
      if (stored.fingerprint === fingerprint && Array.isArray(stored.dependencies) && stored.dependencies.every(entry => inside(root, entry.path) && existsSync(resolve(root, entry.path)) && hashFile(resolve(root, entry.path)) === entry.hash)) cached = stored.result;
    }
  } catch { /* Corrupt or unavailable caches are never acceptance evidence. */ }
  return {
    cached, fingerprint,
    save(result, loadedModules) {
      try {
        if (!safeDirectory()) return;
        const dependencies = [...loadedModules].filter(file => !sources.includes(file)).map(file => ({path: slash(relative(root, file)), hash: hashFile(file)}));
        mkdirSync(directory, {recursive:true});
        const temporary = `${path}.${process.pid}.tmp`;
        writeFileSync(temporary, JSON.stringify({fingerprint, dependencies, result}), {flag:'wx'});
        renameSync(temporary, path);
      } catch { /* Read-only workspaces can still build an uncached catalog. */ }
    },
  };
}

export function catalogRuntime(root, runtime, existingScan, options = {}) {
  const app = resolve(root, runtime.app), base = join(app, 'apps/api/src');
  const sources = walk(base, path => /\.[cm]?tsx?$/.test(path) && !/\.(?:spec|test)\.tsx?$/.test(path));
  const directory = join(base, 'product-contracts');
  const contracts = existsSync(directory) && lstatSync(directory).isDirectory()
    ? readdirSync(directory, {withFileTypes:true}).filter(entry => entry.isFile())
      .map(entry => join(directory,entry.name)).filter(productContractFile).sort() : [];
  const versionPath = join(app, 'apps/api/core-version.json');
  const cache = options.cache === false ? { save() {} } : metadataCache(root, runtime, [...sources, ...contracts], versionPath);
  if (cache.cached) return {...cache.cached, cache:{hit:true, fingerprint:cache.fingerprint}};
  const scan = existingScan || scanner(root), {ts} = scan;
  const plugins = [], seen = new Map(), diagnostics = [];
  const add = (value, path, symbol, registered = false) => {
    const plugin = pluginMetadata(value, slash(relative(root, path)), symbol);
    if (!plugin) return;
    const key = `${plugin.id}:${plugin.path}`;
    if (seen.has(key)) {
      const previous = seen.get(key);
      if ((registered && previous.registered) || (!registered && !previous.registered && previous.symbol !== symbol)) diagnostics.push({ severity: 'error', code: 'duplicate-plugin-definition', plugin: plugin.id, path: plugin.path, symbols: [previous.symbol, symbol] });
      return;
    }
    if (value.dependencies === UNKNOWN || value.coreCompatibility === UNKNOWN) diagnostics.push({ severity: 'error', code: 'unresolved-plugin-contract', plugin: plugin.id, path: plugin.path });
    seen.set(key, { registered, symbol }); plugins.push({ ...plugin, registered });
  };
  // Resolve actual register(...) arguments, including factories and for-of registries.
  const main = join(base, 'main.ts');
  if (existsSync(main)) {
    const module = scan.load(main);
    const visit = node => {
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'register' && node.arguments.length === 1) {
        let scope = {}, enclosing = node.parent;
        while (enclosing && enclosing !== module.source) {
          if (ts.isForOfStatement(enclosing) && ts.isVariableDeclarationList(enclosing.initializer)) {
            const variable = enclosing.initializer.declarations[0]?.name;
            const iterable = scan.evaluate(enclosing.expression, module);
            if (variable && ts.isIdentifier(variable) && Array.isArray(iterable)) {
              for (const item of iterable) add(scan.evaluate(node.arguments[0], module, { ...scope, [variable.text]: item }), main, node.arguments[0].getText(module.source), true);
              return;
            }
          }
          enclosing = enclosing.parent;
        }
        const expression = node.arguments[0].getText(module.source);
        const value = scan.evaluate(node.arguments[0], module, scope);
        add(value, main, expression, true);
        if ((!value || value === UNKNOWN || value.id === UNKNOWN || value.version === UNKNOWN) && /plugin/i.test(expression)) diagnostics.push({ severity: 'error', code: 'unresolved-plugin-registration', path: slash(relative(root, main)), expression });
      }
      ts.forEachChild(node, visit);
    };
    visit(module.source);
  }
  // Include exported definitions not yet wired into a runtime, making generated plugins visible.
  for (const file of sources) {
    // Only potential definition modules need an AST; regular domain code is hash-checked.
    const text = scan.modules.get(file)?.source.text ?? readFileSync(file, 'utf8');
    if (!/\b(?:PluginDefinition|RecordPlugin|definePlugin)\b|export\s+(?:const|function)\s+\w*plugin/i.test(text)) continue;
    const module = scan.load(file, text);
    for (const [name, declaration] of module.declarations) {
      if (!declaration || (!/plugin/i.test(name) && !/PluginDefinition/.test(declaration.parent?.type?.getText(module.source) || ''))) continue;
      const value = scan.evaluate(declaration, module);
      if (Array.isArray(value)) for (const item of value) add(item?.plugin || item, file, name);
      else add(value?.plugin || value, file, name);
    }
  }
  let coreVersion;
  if (existsSync(versionPath)) coreVersion = JSON.parse(readFileSync(versionPath, 'utf8'));
  else diagnostics.push({ severity: 'warning', code: 'core-version-unavailable', path: slash(relative(root, versionPath)) });
  plugins.sort((left, right) => left.id.localeCompare(right.id));
  diagnostics.push(...diagnosePlugins(plugins, coreVersion));
  const externalContracts = readProductContracts(root, runtime.id, contracts, diagnostics);
  const result = { id: runtime.id, app: runtime.app, coreVersion, plugins, externalContracts, diagnostics };
  cache.save(result, scan.modules.keys());
  return {...result, cache:{hit:false, fingerprint:cache.fingerprint}};
}

function stable(value) { if (Array.isArray(value)) return value.map(stable); if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])])); return value; }
export function buildCatalog(root, config, runtimeId, options = {}) {
  const selected = config.runtimes.filter(runtime => !runtimeId || runtime.id === runtimeId);
  if (runtimeId && !selected.length) throw new Error(`Unknown runtime: ${runtimeId}`);
  const runtimes = selected.map(runtime => catalogRuntime(root, runtime, undefined, options));
  const diagnostics = runtimes.flatMap(runtime => runtime.diagnostics.map(item => ({ runtime: runtime.id, ...item })));
  checkProductContracts(runtimes, diagnostics);
  const versions = new Map();
  for (const runtime of runtimes) for (const plugin of runtime.plugins) {
    if (!plugin.registered) continue;
    const signature = JSON.stringify(stable({ version: plugin.version, dependencies: [...plugin.dependencies].sort(), parentPlugin: plugin.parentPlugin, coreCompatibility: plugin.coreCompatibility || { minVersion: '1.0.0', maxExclusive: '2.0.0', pluginApiVersion: 1 }, capabilities: plugin.capabilities, actions: plugin.actions, events: plugin.events, contributions: plugin.contributions }));
    const previous = versions.get(plugin.id);
    if (previous && previous.signature !== signature) diagnostics.push({ severity: 'error', code: 'divergent-plugin-contract', plugin: plugin.id, runtimes: [previous.runtime, runtime.id], paths: [previous.path, plugin.path] });
    else if (!previous) versions.set(plugin.id, { runtime: runtime.id, signature, path: plugin.path });
  }
  return { runtimes, diagnostics, ok: !diagnostics.some(item => item.severity === 'error') };
}

function option(args, name) { const index = args.indexOf(name); return index >= 0 ? args[index + 1] : undefined; }
function explicitFiles(args) {
  const index = args.indexOf('--files');
  if (index < 0) return null;
  const files = [];
  for (let position = index + 1; position < args.length && !args[position].startsWith('--'); position++) files.push(...args[position].split(','));
  return files.filter(Boolean);
}
function changedFiles(root, args) {
  const supplied = explicitFiles(args);
  if (supplied) return supplied;
  const git = argv => execFileSync('git', argv, { cwd: root, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }).split('\0').filter(Boolean);
  const requested = option(args, '--base');
  const files = [...git(['diff', '--name-only', '-z', '--no-renames']), ...git(['diff', '--cached', '--name-only', '-z', '--no-renames']), ...git(['ls-files', '--others', '--exclude-standard', '-z'])];
  if (requested) {
    const hash = execFileSync('git', ['rev-parse', '--verify', '--end-of-options', `${requested}^{commit}`], { cwd: root, encoding: 'utf8' }).trim();
    files.push(...git(['diff', '--name-only', '-z', '--no-renames', hash, 'HEAD', '--']));
  }
  return unique(files);
}
function check(id, cwd, command, reason, extra = {}) { return { id, cwd, command, reason, ...extra }; }
export function analyzeImpact(root, config, inputFiles, {reference} = {}) {
  return inspectImpactGraph(root, config, inputFiles, {reference});
}

// Optional streaming observation is deliberately excluded from the P07 receipt.
export function inspectImpactGraph(root, config, inputFiles, {reference,onImport,graph} = {}) {
  for (const path of inputFiles) if (!inside(root, path)) throw new Error(`Changed path escapes the repository: ${path}`);
  const files = unique(inputFiles.map(path => slash(relative(root, resolve(root, path))))).sort();
  const knownPaths = new Set(files);
  for(const pkg of config.sharedPackages||[])for(const mapping of pkg.files||[])for(const runtime of config.runtimes)if(!mapping.runtimes||mapping.runtimes.includes(runtime.id))knownPaths.add(slash(join(runtime.app,mapping.target)));
  const structural = reference === undefined ? undefined : analyzeStructuralDiff(root, files, parser(root), reference);
  const structuralReceipt = structural ? {structural} : {};
  const protectedPaths = files.filter(path => ['core','forge','extension'].includes(destination(path)));
  const review = Boolean(structural && protectedPaths.length);
  const inventory = graph ?? (review ? valueInventory() : null);
  const observeImport = inventory && onImport && onImport !== inventory.onImport
    ? (from,to,specifier) => {
        inventory.onImport(from,to,specifier);
        onImport(from,to,specifier);
      }
    : inventory?.onImport ?? onImport;

  const modelImpact=inspectDomainModelImpact(root,config,files);
  const toolingTests = changed => {
    const sources=walk(resolve(root,'tools/orbit'),path=>/\.[cm]?[jt]sx?$/.test(path));
    const all=sources.filter(path=>/\.test\.mjs$/.test(path)).map(path=>slash(relative(root,path))).sort();
    if(changed.some(path=>path==='orbit.workspace.json'||path==='package.json'))return {tests:all,computedSites:[],scannedTooling:false};
    const tools=changed.filter(path=>path.startsWith('tools/orbit/'));
    if(!tools.length)return {tests:[],computedSites:[],scannedTooling:false};
    const reverse=new Map(),scan=importScanner(root,knownPaths);
    for(const file of sources)for(const {to:target,specifier} of scan.inspect(file)){
      observeImport?.(slash(relative(root,file)),target&&slash(relative(root,target)),specifier);
      if(!target)continue;
      const key=slash(relative(root,target));if(!reverse.has(key))reverse.set(key,new Set());reverse.get(key).add(slash(relative(root,file)));
    }
    const selected=new Set();
    for(const path of tools){
      const visited=new Set([path]),queue=[path];
      for(let i=0;i<queue.length;i++)for(const dependent of reverse.get(queue[i])||[])if(!visited.has(dependent)){visited.add(dependent);queue.push(dependent);}
      const sibling=path.replace(/\.mjs$/,'.test.mjs');
      const affected=all.filter(test=>visited.has(test)||test===sibling);
      if(!affected.length)return {tests:all,computedSites:scan.computedSites(),scannedTooling:true}; // A tool without a known test consumer requires conservative coverage.
      affected.forEach(test=>selected.add(test));
    }
    return {tests:[...selected].sort(),computedSites:scan.computedSites(),scannedTooling:true};
  };
  const passive = path => /^(?:docs\/|Data Doc\/|tools\/orbit\/|README|MONOREPO|AGENTS\.md)/.test(path);
  if (files.every(passive)&&!modelImpact.length) {
    const checks = [];
    if (files.length && existsSync(resolve(root, 'scripts/verify-plugin-compatibility.mjs'))) checks.push(check('plugin-compatibility', '.', ['node', 'scripts/verify-plugin-compatibility.mjs'], 'Common plugin contracts must remain compatible across runtimes.'));
    const {tests,computedSites,scannedTooling}=toolingTests(files);
    if (files.some(path => path.startsWith('tools/orbit/')) && tests.length) checks.push(check('orbit-tooling', '.', ['node', '--test', '--test-concurrency=1', ...tests], 'Development tooling changed.', { env: { ORBIT_TEST_RUNTIME: 'dev' } }));
    const computed=configuredModuleReview(root,config,computedSites,knownPaths);
    return {files, impactedFiles:files, runtimes:[], checks, ...structuralReceipt, projectedFiles:[], dependencyTrace:[], testSelection:{tooling:tests,unit:[],integration:[],browser:[]}, computedModuleReview:{scannedTooling,scannedRuntimeSources:false,...computedModuleSummary(computed,new Set(files)),sites:computed.slice(0,100),truncated:computed.length>100}, unknownFiles:[], conservative:false, requiresMilestone:files.length>0, notes:['Tooling/documentation fast path: application ASTs are not loaded.', 'Computed module call sites require review before treating the literal dependency trace as exhaustive.', 'Existing mandatory card checks still apply.']};
  }
  const scanImports=importScanner(root,knownPaths), reverse = new Map(), edgeKinds=new Map(), sourceFiles = [];
  function addEdge(from,to,kind){
    if(!reverse.has(from))reverse.set(from,new Set());reverse.get(from).add(to);
    const key=`${from}\0${to}`;if(!edgeKinds.has(key))edgeKinds.set(key,new Set());edgeKinds.get(key).add(kind);
  }
  for(const model of modelImpact)for(const from of model.causes)for(const to of model.paths)if(from!==to)addEdge(from,to,'domain-model-provenance');
  for (const runtime of config.runtimes) sourceFiles.push(...walk(resolve(root, runtime.app, 'apps'), path => /\.[cm]?[jt]sx?$/.test(path)));
  for (const shared of config.sharedPackages || []) {
    const sharedPath = shared.path || shared.source || shared.root;
    if (typeof sharedPath === 'string') sourceFiles.push(...walk(resolve(root, sharedPath), path => /\.[cm]?[jt]sx?$/.test(path)));
  }
  sourceFiles.push(...unique(runtimeModuleDependencies.map(item=>resolve(root,item.source))).filter(path=>existsSync(path)&&statSync(path).isFile()&&inside(root,realpathSync(path))));
  for (const file of unique(sourceFiles)) {
    for (const {to:target,specifier} of scanImports.inspect(file)) {
      observeImport?.(slash(relative(root,file)),target&&slash(relative(root,target)),specifier);
      if (target) addEdge(slash(relative(root,target)),slash(relative(root,file)),'import');
    }
  }
  const moduleSites=configuredModuleReview(root,config,scanImports.computedSites(),knownPaths);
  for(const site of moduleSites)for(const candidate of site.candidates)if(candidate.available||candidate.knownPath){
    observeImport?.(site.from,candidate.path,candidate.path);
    addEdge(candidate.path,site.from,'configured-module');
  }
  const pluginCatalogs = new Map();
  for (const runtime of config.runtimes) {
    const catalog = catalogRuntime(root, runtime);
    pluginCatalogs.set(runtime.id, catalog);
    const byId = new Map(catalog.plugins.map(plugin => [plugin.id, plugin]));
    for (const plugin of catalog.plugins) for (const dependency of Array.isArray(plugin.dependencies) ? plugin.dependencies : []) {
      const owner = byId.get(dependency);
      if (!owner) continue;
      observeImport?.(plugin.path,owner.path,dependency);
      addEdge(owner.path,plugin.path,'plugin-dependency');
    }
  }
  if (review) {
    structural.boundary = boundaryReview(root, config, protectedPaths, structural, inventory);
    if (structural.boundary.status === 'blocked') structuralReceipt.ok = false;
  }
  const sharedRoots = [];
  for (const shared of config.sharedPackages || []) {
    if (shared.path) sharedRoots.push(slash(shared.path));
    const mappedSources = new Set((shared.files || []).map(mapping => slash(join(shared.path, mapping.source))));
    const packageChanges = files.filter(path => shared.path && path.startsWith(`${slash(shared.path)}/`) && !mappedSources.has(path));
    for (const path of packageChanges) {
      for (const source of mappedSources) addEdge(path,source,'shared-package');
    }
    for (const mapping of shared.files || []) {
      if (!shared.path || !mapping.source || !mapping.target) continue;
      const source = slash(join(shared.path, mapping.source));
      for (const runtime of config.runtimes) if (!mapping.runtimes || mapping.runtimes.includes(runtime.id)) addEdge(source,slash(join(runtime.app,mapping.target)),'projection');
    }
  }
  const impacted = new Set(files), queue = [...files],dependencyTrace=[];
  for(let position=0;position<queue.length;position++)for(const dependent of [...(reverse.get(queue[position])||[])].sort())if(!impacted.has(dependent)){
    const cause=queue[position];impacted.add(dependent);queue.push(dependent);
    dependencyTrace.push({from:cause,to:dependent,kinds:[...(edgeKinds.get(`${cause}\0${dependent}`)||[])].sort()});
  }
  const unknown = files.filter(path => !config.runtimes.some(runtime => path.startsWith(`${runtime.app}/`))
    && !sharedRoots.some(base => path.startsWith(`${base}/`))
    && !modelImpact.some(model=>model.paths.includes(path))
    && !/^(?:docs\/|Data Doc\/|tools\/orbit\/|scripts\/verify-plugin-compatibility\.mjs$|README|MONOREPO|AGENTS\.md)/.test(path));
  const runtimes = [], checks = [], testSelection={unit:[],integration:[],browser:[],tooling:[]};
  const sourcePaths=unique(sourceFiles.map(path=>slash(relative(root,path))));
  const projectedFiles = unique((config.sharedPackages||[]).flatMap(pkg=>(pkg.files||[]).filter(mapping=>pkg.path&&impacted.has(slash(join(pkg.path,mapping.source)))).flatMap(mapping=>config.runtimes.filter(runtime=>!mapping.runtimes||mapping.runtimes.includes(runtime.id)).map(runtime=>slash(join(runtime.app,mapping.target)))))).sort();
  if (files.length && existsSync(resolve(root, 'scripts/verify-plugin-compatibility.mjs'))) checks.push(check('plugin-compatibility', '.', ['node', 'scripts/verify-plugin-compatibility.mjs'], 'Common plugin contracts must remain compatible across runtimes.'));
  for (const runtime of config.runtimes) {
    const affected = [...impacted].filter(path => path.startsWith(`${runtime.app}/`));
    const broad = unknown.length > 0;
    const apiBroad=broad||affected.some(path=>path.includes('/sql/migrations/')||path===`${runtime.app}/apps/api/tsconfig.json`||path===`${runtime.app}/apps/api/package.json`||path===`${runtime.app}/package-lock.json`||path===`${runtime.app}/package.json`);
    const webBroad=broad||affected.some(path=>path===`${runtime.app}/apps/web/tsconfig.json`||path===`${runtime.app}/apps/web/package.json`||path===`${runtime.app}/package-lock.json`||path===`${runtime.app}/package.json`);
    if (!affected.length && !broad) continue;
    const api = broad || affected.some(path => path.includes('/apps/api/') || /(?:package(?:-lock)?\.json|tsconfig\.json)$/.test(path));
    const web = broad || affected.some(path => path.includes('/apps/web/') || /(?:package(?:-lock)?\.json|tsconfig\.json)$/.test(path));
    const entry = { id: runtime.id, files: affected.sort(), plugins: (pluginCatalogs.get(runtime.id)?.plugins || []).filter(plugin => impacted.has(plugin.path)).map(plugin => plugin.id), conservative: broad||apiBroad||webBroad, reasons: broad ? [`Unclassified repository changes: ${unknown.join(', ')}`] : ['Changed source, transitive import, or runtime configuration.'] };
    if(!broad&&(apiBroad||webBroad))entry.reasons.push('Migration or runtime configuration changes require broader test selection.');
    runtimes.push(entry);
    if (api && existsSync(resolve(root, runtime.app, 'apps/api/tsconfig.json'))) checks.push(check(`${runtime.id}:api:typecheck`, runtime.app, ['node', 'node_modules/typescript/bin/tsc', '--noEmit', '-p', 'apps/api/tsconfig.json'], 'API source or a dependency changed.'));
    if (web && existsSync(resolve(root, runtime.app, 'apps/web/tsconfig.json'))) checks.push(check(`${runtime.id}:web:typecheck`, runtime.app, ['node', 'node_modules/typescript/bin/tsc', '--noEmit', '--incremental', 'false', '-p', 'apps/web/tsconfig.json'], 'Web source or a dependency changed.'));
    const tests=unique([...affected,...sourcePaths.filter(path=>apiBroad&&path.startsWith(`${runtime.app}/apps/api/`)||webBroad&&path.startsWith(`${runtime.app}/apps/web/`))]).filter(path=>/\.(?:spec|test)\.[cm]?[jt]sx?$/.test(path)&&existsSync(resolve(root,path))).sort();
    const integrationTests=tests.filter(path=>/\.(?:integration|postgres)\.(?:spec|test)\./.test(path));
    const browserTests=tests.filter(path=>/\.browser\.(?:spec|test)\./.test(path));
    const unitTests=tests.filter(path=>!integrationTests.includes(path)&&!browserTests.includes(path));
    testSelection.unit.push(...unitTests);testSelection.integration.push(...integrationTests);testSelection.browser.push(...browserTests);
    const automaticTests=tests.filter(path=>/\.(?:spec|test)\.tsx?$/.test(path)&&!/\.(?:integration|browser)\.spec\./.test(path));
    const apiTests=automaticTests.filter(path=>!path.startsWith(`${runtime.app}/apps/web/`));
    const webTests=automaticTests.filter(path=>path.startsWith(`${runtime.app}/apps/web/`));
    if (api && apiBroad && existsSync(resolve(root,runtime.app,'apps/api/package.json')) && JSON.parse(readFileSync(resolve(root,runtime.app,'apps/api/package.json'),'utf8')).scripts?.test) {
      checks.push(check(`${runtime.id}:api:unit`, `${runtime.app}/apps/api`, ['npm', 'test'], 'Conservative API coverage for configuration, migration or unclassified changes.'));
    } else if (apiTests.length) checks.push(check(`${runtime.id}:unit:affected`, runtime.app, ['node', '--import', 'tsx', '--test', '--test-concurrency=1', ...apiTests.map(path => path.slice(runtime.app.length + 1))], 'These test files import affected code.', { env: { TSX_TSCONFIG_PATH: 'apps/api/tsconfig.json' } }));
    if(webTests.length)checks.push(check(`${runtime.id}:web:unit:affected`,runtime.app,['node','--import','tsx','--test','--test-concurrency=1',...webTests.map(path=>path.slice(runtime.app.length+1))],'Web tests affected by dependencies or configuration.',{env:{TSX_TSCONFIG_PATH:'apps/web/tsconfig.json'}}));
    if (affected.some(path => path.includes('/sql/migrations/'))) entry.reasons.push('Database changes require migration review and an isolated integration milestone.');
  }
  const toolingChanged=unique([...files,...[...impacted].filter(path=>path.startsWith('tools/orbit/'))]);
  const {tests:toolTests,computedSites,scannedTooling}=toolingTests(toolingChanged);testSelection.tooling=toolTests;
  const combined=new Map();for(const site of [...moduleSites,...configuredModuleReview(root,config,computedSites,knownPaths)])combined.set(`${site.from}:${site.line}:${site.column}`,site);
  const computed=[...combined.values()];
  if (toolingChanged.some(path => /^(?:tools\/orbit\/|orbit\.workspace\.json|package\.json)/.test(path)) && toolTests.length) checks.push(check('orbit-tooling', '.', ['node', '--test', '--test-concurrency=1', ...toolTests], 'Development tooling changed or consumes a changed declared runtime module.', { timeout: 900_000, env: { ORBIT_TEST_RUNTIME: 'dev' } }));
  return { files, impactedFiles: [...impacted].sort(), runtimes, checks, ...structuralReceipt, ...(modelImpact.length?{modelImpact}:{}), projectedFiles, dependencyTrace, importScan:scanImports.counts(), testSelection,computedModuleReview:{scannedTooling,scannedRuntimeSources:true,...computedModuleSummary(computed,impacted),sites:computed.slice(0,100),truncated:computed.length>100}, unknownFiles: unknown, conservative: unknown.length > 0 || runtimes.some(runtime=>runtime.conservative), requiresMilestone: files.length > 0, notes: ['Checks are recommendations only; no process is executed.', 'Configured module edges identify possible targets; unresolved calls and actual execution paths require review.', 'Existing card write_scope and post_execution_checks remain mandatory.', 'The milestone broadens functional and integration coverage; service lifecycle and browser execution follow project authorization rules.'] };
}

export async function execute(command, args, context) {
  if (command === 'catalog') {
    if(args.includes('--functional')){
      const {captureFunctionalCatalog,verifyFunctionalCatalog}=await import('./functional-catalog.mjs');
      const runtime=option(args,'--runtime'),routeEvidence=option(args,'--routes');
      if((args.includes('--runtime')&&!runtime)||(args.includes('--routes')&&!routeEvidence))throw new Error('Functional catalog options require explicit values.');
      if(args.includes('--verify'))return verifyFunctionalCatalog(context,runtime);
      return captureFunctionalCatalog(context,buildCatalog(context.root,context.config,runtime),{runtimeId:runtime,write:args.includes('--write'),routeEvidence});
    }
    if(args.includes('--dependencies')){
      const runtime=option(args,'--runtime'),path=option(args,'--path');
      if(args.includes('--path')&&!path||args.includes('--runtime')&&!runtime)throw new Error('Dependency inventory requires an explicit option value.');
      const architecture=args.includes('--architecture')
        ? JSON.parse(readFileSync(resolve(context.root,architectureProjection),'utf8')).nodes : undefined;
      const rolePlan=option(args,'--role-plan'),proposedLayer=option(args,'--proposed-layer');
      if(args.includes('--role-plan')&&!rolePlan||args.includes('--proposed-layer')&&(!proposedLayer||!path)||rolePlan&&proposedLayer)throw new Error('Role preview requires a plan or one source and proposed layer.');
      let roleProposals;
      if(rolePlan){const file=safePath(context.root,rolePlan);if(!lstatSync(file).isFile()||lstatSync(file).size>256_000)throw new Error('Role plan requires a bounded JSON file.');roleProposals=JSON.parse(readFileSync(file,'utf8'));}
      if(args.includes('--actor-email')&&!option(args,'--actor-email'))throw new Error('--actor-email exige um valor.');
      const actor=observationActor({'actor-bootstrap':args.includes('--actor-bootstrap')?true:undefined,'actor-email':option(args,'--actor-email')});
      const started=Date.now();
      const result=dependencyInventory(context.root,context.config,{runtime,path,details:args.includes('--details'),architecture,cycles:args.includes('--cycles')||!!actor,verifyCycles:args.includes('--verify-cycles'),verifyBoundaries:args.includes('--verify-boundaries'),roleProposals,proposedLayer});
      return actor?{...result,telemetry:await observeArchitecture(context,dependencyCycleObservation(result),actor,Date.now()-started)}:result;
    }
    return buildCatalog(context.root, context.config, option(args, '--runtime'));
  }
  if (command === 'impact') {
    if(args.includes('--actor-email')&&!option(args,'--actor-email'))throw new Error('--actor-email exige um valor.');
    const actor=observationActor({'actor-bootstrap':args.includes('--actor-bootstrap')?true:undefined,'actor-email':option(args,'--actor-email')});
    const started=Date.now(),result=analyzeImpact(context.root,context.config,changedFiles(context.root,args),{reference:option(args,'--base')||'HEAD'});
    const {observeKnowledgeImpact}=await import('./knowledge-impact.mjs');
    const {functionalRuleImpact}=await import('./functional-catalog.mjs');
    result.impactDigest = impactDigest(result);
    result.functionalRuleImpact=functionalRuleImpact(context,result);
    const knowledgeImpact=await observeKnowledgeImpact(context,result);
    return actor?{...result,knowledgeImpact,telemetry:await observeArchitecture(context,impactObservation({...result,knowledgeImpact}),actor,Date.now()-started)}:{...result,knowledgeImpact};
  }
  throw new Error(`Unsupported catalog command: ${command}`);
}

/** Static import edges only; never imports application modules or writes catalog caches. */
export function runtimeImports(root, runtime) {
  const scan=importScanner(root);
  return walk(resolve(root,runtime.app,'apps/api/src'),path=>/\.[cm]?[jt]sx?$/.test(path)&&!/\.(?:spec|test)\.[jt]sx?$/.test(path)).flatMap(file=>
    scan.inspect(file).filter(edge=>edge.to).map(edge=>({from:slash(relative(root,file)),specifier:edge.specifier,to:slash(relative(root,edge.to))})));
}

/** Inventory compile-time, projection and declared plugin dependencies with
 * physical ownership and an optional bounded file-level neighborhood. */
export function dependencyInventory(root,config,{runtime,path,details=false,projectRoot=root,architecture,cycles=false,verifyCycles=false,verifyBoundaries=false,roleProposals,proposedLayer}={}){
  const selected=config.runtimes.filter(item=>!runtime||item.id===runtime);
  if(runtime&&!selected.length)throw new Error('Unknown runtime for dependency inventory.');
  if(!inside(root,projectRoot)||path&&!inside(projectRoot,resolve(root,path)))throw new Error('Dependency inventory path escapes the authorized project.');
  const include=filename=>/\.[cm]?[jt]sx?$/.test(filename)&&!/\.(?:spec|test)\.[cm]?[jt]sx?$/.test(filename);
  const within=filename=>inside(projectRoot,filename);
  const scopes=[
    ...selected.map(item=>({directory:resolve(root,item.app,'apps'),owner:item.id})),
    ...(config.sharedPackages||[]).map(item=>({directory:resolve(root,item.path),owner:item.id||item.path})),
  ];
  if(!runtime)scopes.push({directory:resolve(root,'tools/orbit'),owner:'Orbit CLI'},{directory:resolve(root,'scripts'),owner:'scripts'});
  // Next rewrites these declaration imports on dev/build. A clean clone has no
  // generated routes and the inventory already excludes .next* output trees.
  const nextDeclarations=new Set(selected.map(item=>resolve(root,item.app,'apps/web/next-env.d.ts')));
  const generatedRouteTypes=/^\.\/\.next(?:-[\w-]+)?\/(?:dev\/)?types\/(?:routes|root-params)\.d\.ts$/;
  const nodes=new Map(),edges=[],unresolved=[],external=new Map(),boundaries=[],pluginCatalogsOmitted=[];
  const projections=new Map(),canonicalForTarget=new Map(),observedImports=new Map();
  const scan=importScanner(root,undefined,architecture?true:path?resolve(root,path):false);
  const pluginContracts=[];
  function layer(file){
    if(file.includes('/apps/web/')||file.startsWith('packages/orbit-ui/'))return 'presentation';
    if(file.includes('/src/domain/'))return 'domain';
    if(file.includes('/src/application/')||file.includes('/src/use-cases/'))return 'application';
    if(file.includes('/src/ports/'))return 'ports';
    if(file.includes('/src/adapters/'))return 'adapters';
    if(file.includes('/src/infrastructure/')||/\/src\/(?:db|migrate)\.[jt]s$/.test(file)||file.endsWith('/dev-watch-core.mjs'))return 'infrastructure';
    if(file.includes('/src/plugins/')||/\.plugin\.[jt]sx?$/.test(file))return 'plugins';
    if(file.includes('/src/execution/'))return 'execution';
    if(file.includes('/apps/api/'))return 'api';
    if(file.startsWith('tools/orbit/')||file.startsWith('scripts/'))return 'engineering';
    return 'shared';
  }
  function addNode(file,owner){
    if(!nodes.has(file))nodes.set(file,{path:file,owner,layer:layer(file)});
  }
  function ownerOf(file){
    return scopes.find(scope=>inside(scope.directory,resolve(root,file)))?.owner||'repository';
  }
  function addEdge(from,to,kind,specifier){
    if(!within(resolve(root,from))||!within(resolve(root,to)))return;
    addNode(from,ownerOf(from));addNode(to,ownerOf(to));
    const edge={from,to,kind,...(specifier?{specifier}:{})};
    edges.push(edge);
    return edge;
  }
  const files=unique(scopes.flatMap(scope=>{
    if(!within(scope.directory)&&!inside(scope.directory,projectRoot))return [];
    const base=within(scope.directory)?scope.directory:projectRoot;
    return walk(base,include);
  })).sort();
  for(const absolute of files){
    const file=slash(relative(root,absolute));
    addNode(file,ownerOf(file));
    for(const {specifier,to} of scan.inspect(absolute)){
      if(nextDeclarations.has(absolute)&&generatedRouteTypes.test(specifier))continue;
      if(to){
        if(within(to)){
          const target=slash(relative(root,to));
          addEdge(file,target,'import',specifier);
          observedImports.set(file+'\0'+specifier,target);
        }
        else boundaries.push({from:file,kind:'outside-project'});
      }else if(specifier.startsWith('.')||specifier.startsWith('@/')){
        unresolved.push({from:file,specifier});
      }else{
        const name=specifier.startsWith('@')?specifier.split('/').slice(0,2).join('/'):specifier.split('/')[0];
        const key=/^(?:node:)?(?:@[\w.-]+\/)?[\w.-]+$/.test(name)?name:'other';
        external.set(key,(external.get(key)||0)+1);
      }
    }
  }
  const computed=configuredModuleReview(root,config,scan.computedSites(),new Set(),projectRoot);
  for(const site of computed)for(const candidate of site.candidates)if(candidate.available)addEdge(site.from,candidate.path,'configured-module',site.declaredKey);
  function addProjection(source,target,runtimeId){
    if(!within(resolve(root,source))||!within(resolve(root,target)))return;
    if(!existsSync(resolve(root,source))||!existsSync(resolve(root,target)))return;
    addEdge(target,source,'projection');
    canonicalForTarget.set(target,source);
    const copies=projections.get(source)||[];
    copies.push({target,runtime:runtimeId});
    projections.set(source,copies);
  }
  if(process.env.ORBIT_VALIDATION_EXTRACTION){
    const shared=inspectReleaseShared({root,config});
    if(shared.diagnostics.length||shared.projections.length||shared.locks.length)throw Error('Unverified release projections');
    for(const copy of shared.projectionStates){
      if(!selected.some(item=>item.id===copy.runtime))continue;
      // Keep each physical import in the graph. A different historical copy
      // cannot resolve an import introduced only by the newer package.
      const historical=shared.extraction.products.includes(copy.runtime)&&
        (!scan.digest(resolve(root,copy.path))||scan.digest(resolve(root,copy.path))!==scan.digest(resolve(root,copy.source)));
      const source=historical?'.git/extracted-packages/'+copy.source:copy.source;
      addProjection(source,copy.path,copy.runtime);
    }
  }else for(const pkg of config.sharedPackages||[])for(const mapping of pkg.files||[]){
    const source=slash(join(pkg.path,mapping.source));
    for(const item of selected){
      if(mapping.runtimes&&!mapping.runtimes.includes(item.id))continue;
      addProjection(source,slash(join(item.app,mapping.target)),item.id);
    }
  }
  const unresolvedAfterProjection=[];
  let resolvedThroughProjection=0;
  for(const item of unresolved){
    const candidates=projections.get(item.from)||[],resolvedTargets=new Map();
    for(const copy of candidates){
      const observed=observedImports.get(copy.target+'\0'+item.specifier);
      if(!observed||!scan.digest(resolve(root,copy.target))||scan.digest(resolve(root,copy.target))!==scan.digest(resolve(root,item.from)))continue;
      const target=canonicalForTarget.get(observed)||observed;
      const runtimes=resolvedTargets.get(target)||[];
      runtimes.push(copy.runtime);
      resolvedTargets.set(target,runtimes);
    }
    if(!resolvedTargets.size){unresolvedAfterProjection.push(item);continue;}
    resolvedThroughProjection++;
    for(const [target,runtimes] of resolvedTargets){
      addNode(target,ownerOf(target));
      edges.push({from:item.from,to:target,kind:'projected-import',specifier:item.specifier,runtimes:runtimes.sort()});
    }
    if([...resolvedTargets.values()].flat().length!==candidates.length)unresolvedAfterProjection.push({...item,unresolvedRuntimes:candidates.map(copy=>copy.runtime).filter(id=>![...resolvedTargets.values()].flat().includes(id))});
  }
  for(const item of selected){
    if(!within(resolve(root,item.app)))continue;
    if(boundaries.some(edge=>edge.from.startsWith(item.app+'/'))){
      pluginCatalogsOmitted.push(item.id);
      continue;
    }
    const catalog=catalogRuntime(root,item,undefined,{cache:false}),byId=new Map(catalog.plugins.map(plugin=>[plugin.id,plugin]));
    for(const plugin of catalog.plugins){
      pluginContracts.push({
        runtime:item.id,id:plugin.id,version:plugin.version,path:plugin.path,canonicalSource:canonicalForTarget.get(plugin.path)||plugin.path,
        dependencies:plugin.dependencies,permissions:plugin.permissions,
        capabilities:(Array.isArray(plugin.capabilities)?plugin.capabilities:[]).map(capability=>capability.id),
        actions:(Array.isArray(plugin.actions)?plugin.actions:[]).map(action=>({id:action.id,permissions:action.permissions||[],requiredCapabilities:action.requiredCapabilities||[],inputSchema:!!action.inputSchema,outputSchema:!!action.outputSchema})),
        events:(Array.isArray(plugin.events)?plugin.events:[]).map(event=>({type:event.type,version:event.version})),
        recordKinds:Object.keys(plugin.contributions?.recordKinds||{}),unresolvedContracts:plugin.unresolvedContracts,
      });
    }
    for(const plugin of catalog.plugins)for(const dependency of Array.isArray(plugin.dependencies)?plugin.dependencies:[]){
      const required=byId.get(dependency);
      if(required){
        const edge=addEdge(plugin.path,required.path,'plugin-dependency');
        if(edge)Object.assign(edge,{pluginId:plugin.id,requiredPluginId:dependency});
      }
    }
  }
  const schemaDeclarations=[],schemaSources=[];
  if(architecture){
    const migrations=unique(scopes.flatMap(scope=>{
      if(!within(scope.directory)&&!inside(scope.directory,projectRoot))return [];
      return walk(within(scope.directory)?scope.directory:projectRoot,file=>file.endsWith('.sql'));
    })).sort();
    const ddlCache=new Map();
    for(const absolute of migrations){
      const file=slash(relative(root,absolute)),content=readFileSync(absolute,'utf8');
      addNode(file,ownerOf(file));
      const digest=createHash('sha256').update(content).digest('hex');
      schemaSources.push([file,digest]);
      if(!ddlCache.has(digest)){
        const declarations=[];
        for(const [index,line] of content.split(/\r?\n/).entries()){
          const match=/^\s*(CREATE(?:\s+OR\s+REPLACE)?\s+(?:TABLE|(?:MATERIALIZED\s+)?VIEW|TYPE|FUNCTION|PROCEDURE|(?:UNIQUE\s+)?INDEX|SCHEMA|TRIGGER|POLICY)|ALTER\s+TABLE)\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-z_][a-z0-9_.]*)/i.exec(line);
          if(match)declarations.push({kind:match[1].toUpperCase(),name:match[2],line:index+1});
        }
        ddlCache.set(digest,declarations);
      }
      for(const declaration of ddlCache.get(digest))schemaDeclarations.push({file,...declaration});
    }
  }
  const declarations=architecture?files.flatMap(absolute=>scan.declarations(absolute).map(declaration=>({file:slash(relative(root,absolute)),...declaration}))):[];
  const grouped=new Map(),ownerGroups=new Map(),edgeCounts={};
  for(const edge of edges){
    const from=nodes.get(edge.from),to=nodes.get(edge.to);
    const key=JSON.stringify([from.layer,to.layer,edge.kind]),ownerKey=JSON.stringify([from.owner,to.owner,edge.kind]);
    grouped.set(key,(grouped.get(key)||0)+1);
    ownerGroups.set(ownerKey,(ownerGroups.get(ownerKey)||0)+1);
    edgeCounts[edge.kind]=(edgeCounts[edge.kind]||0)+1;
  }
  const aggregate=groups=>[...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([key,count])=>{const [from,to,kind]=JSON.parse(key);return {from,to,kind,count};});
  const duplicateSources=new Map();
  for(const absolute of files){
    const file=slash(relative(root,absolute)),runtime=selected.find(item=>file.startsWith(`${item.app}/`));
    if(!runtime||canonicalForTarget.has(file)||file.endsWith('.d.ts'))continue;
    const relativePath=file.slice(runtime.app.length+1),digest=scan.digest(absolute);
    const key=JSON.stringify([relativePath,digest]);
    if(!duplicateSources.has(key))duplicateSources.set(key,{relativePath,digest,copies:[]});
    duplicateSources.get(key).copies.push({runtime:runtime.id,path:file});
  }
  const duplicateCandidates=[...duplicateSources.values()].filter(group=>group.copies.length>1).sort((a,b)=>b.copies.length-a.copies.length||a.relativePath.localeCompare(b.relativePath));
  const canonical=path=>{
    const source=canonicalForTarget.get(path);
    return source&&scan.digest(resolve(root,path))&&scan.digest(resolve(root,path))===scan.digest(resolve(root,source))?source:path;
  };
  const reviewGroups=new Map(),reviewByPath=new Map(),forwarding=new Map();
  let unobservedRoles=0;
  for(const node of nodes.values()){
    const source = canonical(node.path);
    const role = responsibilityLayer(source);
    if (role) {
      node.responsibilityLayer = role;
      continue;
    }
    const {typeOnly, forwarding:specifiers} = scan.moduleRole(resolve(root, source));
    if (typeOnly) {
      node.responsibilityLayer = {layer:'declarations',authority:'explicit-type-module'};
      continue;
    }
    if(specifiers){const group=forwarding.get(source)||{sites:[],specifiers};group.sites.push(node.path);forwarding.set(source,group);}
  }
  const inferredForwarders=resolveForwardingRoles(nodes,edges,forwarding);
  for(const node of nodes.values()){
    if(node.responsibilityLayer)continue;
    const source=canonical(node.path);
    if(!scan.digest(resolve(root,node.path))){unobservedRoles++;continue;}
    const group=reviewGroups.get(source)||{source,sites:[],owners:new Set(),incoming:0,outgoing:0};
    group.sites.push(node.path);group.owners.add(node.owner);reviewGroups.set(source,group);reviewByPath.set(node.path,group);
  }
  for(const edge of edges){
    if(edge.kind!=='import'&&edge.kind!=='projected-import'&&edge.kind!=='configured-module')continue;
    const from=reviewByPath.get(edge.from),to=reviewByPath.get(edge.to);
    if(from&&from!==to)from.outgoing++;
    if(to&&to!==from)to.incoming++;
  }
  const roleReview=[...reviewGroups.values()].map(group=>({...group,sites:group.sites.sort(),owners:[...group.owners].sort()})).sort((a,b)=>b.owners.length-a.owners.length||(b.incoming+b.outgoing)-(a.incoming+a.outgoing)||a.source.localeCompare(b.source));
  const result={schemaVersion:1,operation:'dependency-inventory',readOnly:true,runtime:runtime||'all',scan:scan.counts(),sourceFingerprint:scan.fingerprint(),nodes:nodes.size,edges:edges.length,edgeCounts,layerEdges:aggregate(grouped),ownerEdges:aggregate(ownerGroups),unresolvedLocalCount:unresolvedAfterProjection.length,computedModuleReview:{...computedModuleSummary(computed),...(details?{sites:computed}:{})},resolvedThroughProjection,outsideProjectCount:boundaries.length,pluginCatalogsOmitted,externalImports:Object.fromEntries([...external.entries()].sort(([a],[b])=>a.localeCompare(b))),limitations:['Literal imports, declared plugin dependencies and configured module candidates are inventoried. Configured candidates are conservative edges; actual target execution, indirect loaders, database and remote interactions require separate evidence.','Layer labels reflect observed file paths. Roles use declared layers, reviewed sources and pure forwarders with one resolved target layer.']};
  result.duplicateCandidates={groups:duplicateCandidates.length,repeatedSites:duplicateCandidates.reduce((total,group)=>total+group.copies.length-1,0),...(details?{candidates:duplicateCandidates}:{}),basis:'same relative path and source text SHA-256, excluded existing projections; compatibility still requires review'};
  result.responsibilityReview={inferredForwarders,sourceSites:reviewByPath.size,distinctSources:roleReview.length,unobservedNodes:unobservedRoles,avoidedDuplicateReviews:reviewByPath.size-roleReview.length,...(details?{groups:roleReview}:{}),basis:'unclassified source nodes; identical declared projections grouped for one responsibility review'};
  if(roleProposals!==undefined||proposedLayer!==undefined){
    if(proposedLayer!==undefined){
      const source=reviewByPath.get(slash(relative(root,resolve(root,path??''))))?.source;
      if(!source||roleProposals!==undefined)throw new Error('Role preview requires an unclassified source.');
      roleProposals={[source]:proposedLayer};
    }
    result.rolePreview=previewResponsibilityRoles(nodes,edges,roleReview,roleProposals,canonical,forwarding);
  }
  if(path){
    const file=slash(relative(root,resolve(root,path)));
    if(!nodes.has(file))throw new Error('Requested path is outside the inventoried source graph.');
    const outgoing=edges.filter(edge=>edge.from===file),incoming=edges.filter(edge=>edge.to===file);
    result.neighborhood={node:nodes.get(file),outgoing:outgoing.slice(0,100),incoming:incoming.slice(0,100),outgoingCount:outgoing.length,incomingCount:incoming.length,publicDeclarations:scan.declarations(resolve(root,file)).slice(0,100),pluginContracts:pluginContracts.filter(contract=>contract.path===file||contract.canonicalSource===file).slice(0,20),unresolved:unresolvedAfterProjection.filter(edge=>edge.from===file).slice(0,100),duplicateCopies:duplicateCandidates.find(group=>group.copies.some(copy=>copy.path===file))?.copies.filter(copy=>copy.path!==file)??[]};
    const review=reviewByPath.get(file);
    const computedAtFile=computed.filter(site=>site.from===file);
    result.neighborhood.computedModuleReview={...computedModuleSummary(computedAtFile),sites:computedAtFile.slice(0,100),truncated:computedAtFile.length>100};
    if(review)result.neighborhood.responsibilityReview={...review,sites:review.sites.slice(0,20),owners:[...review.owners].sort()};
  }
  if(architecture){
    result.contractInventory={
      declarationScan:scan.declarationCounts(),declarations:declarations.length,routes:declarations.filter(item=>item.kind==='route').length,
      unresolvedRoutePaths:declarations.filter(item=>item.kind==='route'&&item.path===null).length,
      schemaDeclarations:schemaDeclarations.length,schemaFiles:schemaSources.length,schemaFingerprint:createHash('sha256').update(JSON.stringify(schemaSources)).digest('hex'),pluginDefinitions:pluginContracts.length,
      limitations:['Exported declarations and literal controller decorators and immutable local string constants are source evidence. They do not assert semantic compatibility or runtime authorization.','DDL recognition is limited to explicit literal CREATE and ALTER TABLE statements.']
    };
    if(details)result.contractInventory.details={declarations,schemaDeclarations,pluginContracts};
    const componentSources=architecture.flatMap(component=>typeof component.ownership?.source==='string'?[{id:component.id,source:component.ownership.source}]:[]);
    const componentOwners=new Map();
    for(const file of nodes.keys()){
      const canonical=canonicalForTarget.get(file)||file;
      const matches=componentSources.filter(component=>canonical===component.source||canonical.startsWith(component.source+'/'));
      const specificity=Math.max(0,...matches.map(component=>component.source.length));
      componentOwners.set(file,matches.filter(component=>component.source.length===specificity).map(component=>component.id).sort());
    }
    result.components=Object.fromEntries(architecture.map(component=>{
      const source=component.ownership?.source;
      if(typeof source!=='string')return [component.id,null];
      const scope=new Set([...nodes.keys()].filter(file=>file===source||file.startsWith(source+'/')));
      if(!scope.size)return [component.id,null];
      const outgoing=edges.filter(edge=>scope.has(edge.from)&&!scope.has(edge.to));
      const incoming=edges.filter(edge=>scope.has(edge.to)&&!scope.has(edge.from));
      const sample=items=>items.slice().sort((a,b)=>a.from.localeCompare(b.from)||a.to.localeCompare(b.to)||a.kind.localeCompare(b.kind)).slice(0,5);
      const componentGroups=new Map();
      let unmappedDependencies=0;
      for(const edge of outgoing){
        if(edge.kind==='projection')continue;
        const candidates=componentOwners.get(edge.to).filter(id=>id!==component.id);
        if(!candidates.length){unmappedDependencies++;continue;}
        const key=JSON.stringify([edge.kind,candidates]);
        const group=componentGroups.get(key)||{kind:edge.kind,componentIds:candidates,edges:[]};
        group.edges.push(edge);componentGroups.set(key,group);
      }
      const componentDependencies=[...componentGroups.values()].map(({kind,componentIds,edges})=>({kind,componentIds,count:edges.length,sample:sample(edges).slice(0,2)})).sort((a,b)=>b.count-a.count||a.componentIds.join(',').localeCompare(b.componentIds.join(','))||a.kind.localeCompare(b.kind));
      const references=component.contracts||[],referenced=new Set(references);
      const contractScope=file=>scope.has(file)||referenced.has(file)||references.some(reference=>file.startsWith(reference+'/'));
      const symbols=declarations.filter(item=>contractScope(item.file));
      const routes=symbols.filter(item=>item.kind==='route');
      const schema=schemaDeclarations.filter(item=>contractScope(item.file));
      const plugins=pluginContracts.filter(item=>contractScope(item.path)||contractScope(item.canonicalSource));
      const publicContracts={declarations:symbols.length,types:symbols.filter(item=>item.kind==='type'||item.kind==='interface').length,
        routes:routes.length,schemaDeclarations:schema.length,plugins:plugins.length,
        declarationSample:symbols.filter(item=>item.kind!=='route').slice(0,5),routeSample:routes.slice(0,5),schemaSample:schema.slice(0,5),
        pluginSample:plugins.slice(0,3).map(item=>({...item,permissions:item.permissions.slice(0,12),actions:item.actions.slice(0,8),capabilities:item.capabilities.slice(0,8),events:item.events.slice(0,8)}))};
      return [component.id,{source,files:scope.size,outgoing:outgoing.length,incoming:incoming.length,internal:edges.filter(edge=>scope.has(edge.from)&&scope.has(edge.to)).length,outgoingSample:sample(outgoing),incomingSample:sample(incoming),componentDependencies,unmappedDependencies,publicContracts}];
    }));
  }
  if(cycles||architecture||verifyCycles||verifyBoundaries){
    result.cycleAudit=auditDependencyCycles(root,parser(root),nodes,edges,canonical);
    if(verifyCycles)result.cycleGate=result.cycleAudit.sourceGraph.cycles===0?'passed':'failed';
    if(verifyBoundaries){
      result.boundaryGate=result.cycleAudit.layerViolations.length===0?'passed':'failed';
      result.importGate=unresolvedAfterProjection.length===0?'passed':'failed';
      if(unresolvedAfterProjection.length)result.unresolvedImportSample=unresolvedAfterProjection.slice(0,20);
    }
    if(verifyCycles||verifyBoundaries)result.ok=result.cycleGate!=='failed'&&result.boundaryGate!=='failed'&&result.importGate!=='failed';
  }
  if(details)return {...result,nodeInventory:[...nodes.values()],edgeInventory:edges,unresolvedLocal:unresolvedAfterProjection};
  return result;
}
