// A deliberately bounded interpreter of pure primitive expressions. It never
// loads, transpiles or executes project code. Values remain private to the proof.
const maxCases = 4096;
const maxNodes = 128;
const maxGuards = 32;
const unsupported = Symbol('unsupported predicate');
const reject = () => { throw unsupported; };

function literal(ts, node) {
  if (ts.isStringLiteral(node)) return { value: node.text };
  if (node.kind === ts.SyntaxKind.TrueKeyword) return { value: true };
  if (node.kind === ts.SyntaxKind.FalseKeyword) return { value: false };
  if (node.kind === ts.SyntaxKind.NullKeyword) return { value: null };
  if (ts.isNumericLiteral(node)) {
    const value = Number(node.text);
    if (Number.isFinite(value)) return { value };
  }
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand)) {
    const value = -Number(node.operand.text);
    if (Number.isFinite(value)) return { value };
  }
  return null;
}

function parameterDomain(ts, type) {
  if (!type) return null;
  const primitive = new Map([[ts.SyntaxKind.NumberKeyword,'number'],[ts.SyntaxKind.StringKeyword,'string'],[ts.SyntaxKind.BooleanKeyword,'boolean']]);
  if (primitive.has(type.kind)) return { kind: primitive.get(type.kind) };
  const nodes = ts.isUnionTypeNode(type) ? type.types : [type];
  if (nodes.length > 32) return null;
  const values = nodes.map(node => ts.isLiteralTypeNode(node) ? literal(ts,node.literal) : null);
  if (values.some(value => !value)) return null;
  const distinct = [...new Set(values.map(item => item.value))];
  const kind = typeof distinct[0];
  if (distinct.some(value => typeof value !== kind)) return null;
  return { kind, values: distinct.sort((a,b) => JSON.stringify(a)<JSON.stringify(b)?-1:JSON.stringify(a)>JSON.stringify(b)?1:0) };
}

function parametersOf(ts, node) {
  if (!node || !node.parameters || !node.body || node.parameters.length > 4 || node.typeParameters?.length || node.asteriskToken || node.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.AsyncKeyword)) return null;
  const parameters = new Map();
  for (const parameter of node.parameters) {
    if (!ts.isIdentifier(parameter.name) || parameter.name.text === 'this' || parameter.initializer || parameter.dotDotDotToken || parameter.questionToken || parameters.has(parameter.name.text)) return null;
    const domain = parameterDomain(ts,parameter.type);
    if (!domain) return null;
    parameters.set(parameter.name.text,{ index: parameters.size, domain });
  }
  return parameters;
}

function compiler(ts, parameters) {
  let nodes = 0;
  const constants = [...parameters].map(() => []);
  const aliases = new Map();
  const visit = () => { if (++nodes > maxNodes) reject(); };
  const binary = new Map([
    [ts.SyntaxKind.EqualsEqualsEqualsToken,(a,b)=>a===b], [ts.SyntaxKind.ExclamationEqualsEqualsToken,(a,b)=>a!==b],
    [ts.SyntaxKind.LessThanToken,(a,b)=>a<b], [ts.SyntaxKind.LessThanEqualsToken,(a,b)=>a<=b],
    [ts.SyntaxKind.GreaterThanToken,(a,b)=>a>b], [ts.SyntaxKind.GreaterThanEqualsToken,(a,b)=>a>=b],
  ]);
  const comparisons = new Set([ts.SyntaxKind.LessThanToken,ts.SyntaxKind.LessThanEqualsToken,ts.SyntaxKind.GreaterThanToken,ts.SyntaxKind.GreaterThanEqualsToken]);
  const operand = node => {
    visit();
    if (ts.isParenthesizedExpression(node)) return operand(node.expression);
    const constant = literal(ts,node);
    if (constant) return { constant:true, value:constant.value, evaluate:()=>constant.value, kind:typeof constant.value };
    const parameter = ts.isIdentifier(node) ? parameters.get(node.text) : undefined;
    if (ts.isIdentifier(node) && aliases.has(node.text)) return aliases.get(node.text);
    if (!parameter) reject();
    return { constant:false, index:parameter.index, kind:parameter.domain.kind, values:parameter.domain.values ?? (parameter.domain.kind === 'boolean' ? [false,true] : null), evaluate:values=>values[parameter.index] };
  };
  // A finite opposite operand supplies every boundary needed by an unbounded input.
  const recordBoundaries = (input, opposite) => {
    if (input.constant || input.values) return;
    if (opposite.constant) constants[input.index].push(opposite.value);
    else if (opposite.values) constants[input.index].push(...opposite.values);
    else reject();
  };
  function boolean(node) {
    visit();
    if (ts.isParenthesizedExpression(node)) return boolean(node.expression);
    if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) return () => node.kind === ts.SyntaxKind.TrueKeyword;
    if (ts.isIdentifier(node)) {
      const reference = operand(node);
      if (reference.kind !== 'boolean') reject();
      return reference.evaluate;
    }
    if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
      const expression = boolean(node.operand); return values => !expression(values);
    }
    if (!ts.isBinaryExpression(node)) reject();
    const op = node.operatorToken.kind;
    if (op === ts.SyntaxKind.AmpersandAmpersandToken || op === ts.SyntaxKind.BarBarToken) {
      const left = boolean(node.left), right = boolean(node.right);
      return op === ts.SyntaxKind.AmpersandAmpersandToken ? values=>left(values)&&right(values) : values=>left(values)||right(values);
    }
    const evaluate = binary.get(op);
    if (!evaluate) reject();
    const left = operand(node.left), right = operand(node.right);
    if (left.kind !== right.kind || comparisons.has(op) && left.kind !== 'number') reject();
    recordBoundaries(left,right);
    recordBoundaries(right,left);
    return values=>evaluate(left.evaluate(values),right.evaluate(values));
  }
  function outcome(node) {
    visit();
    if (ts.isParenthesizedExpression(node)) return outcome(node.expression);
    const constant = literal(ts,node);
    if (constant) return () => constant.value;
    if (ts.isIdentifier(node) && aliases.get(node.text)?.constant) return aliases.get(node.text).evaluate;
    if (ts.isConditionalExpression(node)) {
      const condition=boolean(node.condition),yes=outcome(node.whenTrue),no=outcome(node.whenFalse);
      return values=>condition(values)?yes(values):no(values);
    }
    return boolean(node);
  }
  function switchStatement(node, fallthrough) {
    const discriminant = operand(node.expression);
    const cases = [];
    let tail = fallthrough;
    let fallback = fallthrough;
    let hasDefault = false;
    const clauses = node.caseBlock.clauses;
    // Each clause continues at the next clause unless it returns or breaks.
    for (let index = clauses.length - 1; index >= 0; index--) {
      visit();
      const clause = clauses[index];
      tail = statements(clause.statements, tail, fallthrough);
      if (!tail) reject();
      if (ts.isDefaultClause(clause)) {
        if (hasDefault) reject();
        hasDefault = true;
        fallback = tail;
      } else {
        const selector = literal(ts,clause.expression);
        if (!selector) reject();
        if (discriminant.kind !== typeof selector.value) continue;
        recordBoundaries(discriminant,{constant:true,value:selector.value});
        cases.push({value:selector.value,evaluate:tail});
      }
    }
    if (!fallback) reject();
    cases.reverse();
    return values => {
      const selected = discriminant.evaluate(values);
      const clause = cases.find(entry => entry.value === selected);
      return (clause?.evaluate ?? fallback)(values);
    };
  }
  function statement(node, fallthrough, breakTarget) {
    visit();
    if (ts.isBlock(node)) return statements(node.statements,fallthrough,breakTarget);
    if (ts.isReturnStatement(node) && node.expression) return outcome(node.expression);
    if (ts.isBreakStatement(node) && !node.label && breakTarget) return breakTarget;
    if (ts.isSwitchStatement(node)) return switchStatement(node,fallthrough);
    if (ts.isIfStatement(node)) {
      const condition=boolean(node.expression),yes=statement(node.thenStatement,fallthrough,breakTarget),no=node.elseStatement?statement(node.elseStatement,fallthrough,breakTarget):fallthrough;
      if (!yes || !no) reject();
      return values=>condition(values)?yes(values):no(values);
    }
    reject();
  }
  function statements(list,fallthrough,breakTarget,start=0) {
    let tail=fallthrough;
    for(let index=list.length-1;index>=start;index--)tail=statement(list[index],tail,breakTarget);
    return tail;
  }
  function body(node) {
    if (!ts.isBlock(node)) return outcome(node);
    // Only leading immutable bindings can be inlined without tracking lexical scope.
    let start = 0;
    while (start < node.statements.length && ts.isVariableStatement(node.statements[start])) {
      const declarations = node.statements[start++].declarationList;
      if (!(declarations.flags & ts.NodeFlags.Const)) reject();
      for (const declaration of declarations.declarations) {
        visit();
        const { name, initializer } = declaration;
        if (!ts.isIdentifier(name) || !initializer || parameters.has(name.text) || aliases.has(name.text)) reject();
        aliases.set(name.text,operand(initializer));
      }
    }
    return statements(node.statements,null,null,start);
  }
  return {constants,boolean,body};
}

function attempt(task) {
  try { return task(); } catch (error) { if (error!==unsupported) throw error; return null; }
}

/** The comparison of one evaluated operand can be compared even if its source
 * is a property access or call. This says nothing about effects of evaluating it. */
function singleOperand(ts,node,print){
  if(ts.isParenthesizedExpression(node))return singleOperand(ts,node.expression,print);
  if(!ts.isBinaryExpression(node))return null;
  const left=literal(ts,node.left),right=literal(ts,node.right);
  if(Boolean(left)===Boolean(right))return null;
  const constant=(left??right).value;
  const op=node.operatorToken.kind;
  const equality=op===ts.SyntaxKind.EqualsEqualsEqualsToken||op===ts.SyntaxKind.ExclamationEqualsEqualsToken;
  const operations=new Map([[ts.SyntaxKind.EqualsEqualsEqualsToken,(a,b)=>a===b],[ts.SyntaxKind.ExclamationEqualsEqualsToken,(a,b)=>a!==b],[ts.SyntaxKind.LessThanToken,(a,b)=>a<b],[ts.SyntaxKind.LessThanEqualsToken,(a,b)=>a<=b],[ts.SyntaxKind.GreaterThanToken,(a,b)=>a>b],[ts.SyntaxKind.GreaterThanEqualsToken,(a,b)=>a>=b]]);
  const operation=operations.get(op);
  if(!operation||!equality&&typeof constant!=='number')return null;
  const subject=print(left?node.right:node.left);
  return {subject,domains:[{kind:equality?'strict':'number'}],constants:[[constant]],evaluate:values=>left?operation(constant,values[0]):operation(values[0],constant)};
}

/** Capture a whole pure return expression and independently analyzable guard expressions.
 * Branch identity includes unchanged branch bodies; a guard proof alone never proves a function. */
export function predicateProfile(ts,node,tree,print) {
  if(!node?.body)return null;
  const parameters=parametersOf(ts,node);
  const domains=parameters?[...parameters.values()].map(item=>item.domain):null;
  const capture=(compileNode,mode)=>parameters?attempt(()=>{
    const compiled=compiler(ts,parameters);
    const evaluate=mode==='guard'?compiled.boolean(compileNode):compiled.body(compileNode);
    return evaluate?{domains,constants:compiled.constants,evaluate}:null;
  }):null;
  const body=capture(node.body,'outcome'),guards=[];let visited=0;
  const walk=(current,path)=>{
    if(++visited>1024||guards.length>=maxGuards||path.length>120||current!==node.body&&(ts.isFunctionLike(current)||ts.isClassLike(current)))return;
    if(ts.isIfStatement(current)||ts.isConditionalExpression(current)){
      const condition=ts.isIfStatement(current)?current.expression:current.condition;
      const yes=ts.isIfStatement(current)?current.thenStatement:current.whenTrue;
      const no=ts.isIfStatement(current)?current.elseStatement:current.whenFalse;
      // Later guards can see reassigned or shadowed parameters in an effectful body.
      const atEntry=current===node.body||ts.isBlock(node.body)&&(
        current===node.body.statements[0]||ts.isReturnStatement(node.body.statements[0]??node.body)&&current===node.body.statements[0].expression);
      const proof=atEntry?capture(condition,'guard'):null,operand=singleOperand(ts,condition,print);
      if(proof||operand)guards.push({path,condition:print(condition),branches:JSON.stringify([print(yes),print(no)]),line:tree.getLineAndCharacterOfPosition(condition.getStart(tree)).line+1,proof,operand});
    }
    if(ts.isReturnStatement(current)&&current.expression||current===node.body&&!ts.isBlock(current)){
      const expression=ts.isReturnStatement(current)?current.expression:current;
      const operand=singleOperand(ts,expression,print);
      if(operand)guards.push({path,condition:print(expression),branches:'return-expression',line:tree.getLineAndCharacterOfPosition(expression.getStart(tree)).line+1,operand});
    }
    let index=0;ts.forEachChild(current,child=>walk(child,`${path}.${index++}`));
  };
  if(!body)walk(node.body,'body');
  return {body,guards};
}

// Exact next IEEE-754 representable value for the representative of an open cell.
const float = new DataView(new ArrayBuffer(8));
function nextUp(value) {
  if(value===0)return Number.MIN_VALUE;
  float.setFloat64(0,value);float.setBigUint64(0,float.getBigUint64(0)+(value>0?1n:-1n));return float.getFloat64(0);
}
function representatives(domain,constants) {
  if(domain.values)return domain.values;
  if(domain.kind==='boolean')return [false,true];
  if(domain.kind==='strict')return [...new Set(constants),Symbol('other value')];
  if(domain.kind==='string'){
    const values=[...new Set(constants)];let other='';while(values.includes(other))other+='\u0000';return [...values,other];
  }
  const thresholds=[...new Set(constants)].sort((a,b)=>a-b),values=[-Infinity,Infinity,NaN,...thresholds];
  for(let index=0;index+1<thresholds.length;index++){
    const value=nextUp(thresholds[index]);if(value<thresholds[index+1])values.push(value);
  }
  return values;
}
function compare(before,after,budget) {
  if(!before||!after)return {status:'review_required',reason:'unsupported-primitive-expression'};
  if(JSON.stringify(before.domains)!==JSON.stringify(after.domains))return {status:'review_required',reason:'parameter-domain-changed'};
  const cells=before.domains.map((domain,index)=>representatives(domain,[...before.constants[index],...after.constants[index]]));
  const cases=cells.reduce((total,values)=>total*values.length,1);
  if(cases>maxCases)return {status:'review_required',reason:'partition-limit'};
  if(cases>budget.remaining)return {status:'review_required',reason:'analysis-budget-exhausted'};
  budget.remaining-=cases;
  let changed=0,falseToTrue=0,trueToFalse=0,booleanOnly=true;
  const traverse=(index,values)=>{
    if(index<cells.length){for(const value of cells[index])traverse(index+1,[...values,value]);return;}
    const a=before.evaluate(values),b=after.evaluate(values);
    booleanOnly&&=typeof a==='boolean'&&typeof b==='boolean';
    if(Object.is(a,b))return;changed++;
    if(a===false&&b===true)falseToTrue++;
    if(a===true&&b===false)trueToFalse++;
  };
  traverse(0,[]);
  const effect=!changed?'equivalent':!booleanOnly?'output_changed':falseToTrue&&trueToFalse?'mixed':falseToTrue?'expanded':'narrowed';
  return {status:'proved',scope:'declared-primitive-parameters',effect,cases,changedCases:changed,...(booleanOnly?{falseToTrue,trueToFalse}:{})};
}

export function comparePredicateProfiles(before,after,budget) {
  const whole=compare(before?.body,after?.body,budget);
  if(whole.status==='proved')return { ...whole,scope:'pure-return-primitive-domain' };
  const guards=[];
  for(const a of before?.guards??[]){
    const b=after?.guards?.find(candidate=>candidate.path===a.path&&candidate.branches===a.branches);
    if(!b||a.condition===b.condition)continue;
    const proof=compare(a.proof,b.proof,budget);
    if(proof.status==='proved')guards.push({...proof,scope:'guard-expression-primitive-domain',beforeLine:a.line,afterLine:b.line});
    else if(a.operand&&b.operand&&a.operand.subject===b.operand.subject){
      const operand=compare(a.operand,b.operand,budget);
      if(operand.status==='proved')guards.push({...operand,scope:a.branches==='return-expression'?'return-comparison-evaluated-operand':'guard-comparison-evaluated-operand',operandDomain:a.operand.domains[0].kind==='strict'?'all-strict-equality-values':'numbers-only',beforeLine:a.line,afterLine:b.line});
    }
  }
  return {...whole,...(guards.length?{guards}:{})};
}
