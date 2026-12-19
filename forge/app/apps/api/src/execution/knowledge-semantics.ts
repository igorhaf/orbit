import {hashContextText,hashContextValue} from './context-manifest';
import type {KnowledgeRecord} from './knowledge-record-contract';

type Material=Pick<KnowledgeRecord,'category'|'authority'|'statements'|'sources'|'context'>;
type Modality='required'|'permitted'|'prohibited';
type Assertion={modality:Modality;action:string};
export type NormativeRelation={baselineStatement:number;observedStatement:number;baselineHash:string;observedHash:string;modalityBefore:Modality;modalityAfter:Modality;actionHash:string};
export type KnowledgeSemanticComparison={schemaVersion:1;method:'controlled-normative-assertions';baselineCanonicalHash:string;observedCanonicalHash:string;baselineEvidenceHash:string;observedEvidenceHash:string;equivalentStatements:number;conflicts:NormativeRelation[];unresolvedStatements:number};
export type SemanticStatement={index:number;text:string;hash:string};
export type KnowledgeSemanticCandidates={reference:string;baselineDigest:string;observedDigest:string;baseline:SemanticStatement[];observed:SemanticStatement[]};

// Closed grammar for reviewed, standalone normative assertions. The action is
// preserved literally, including its object, scope, spelling and qualifiers.
const modalities:readonly [RegExp,Modality][]=[
  [/^(?:É obrigatório|É exigido) /iu,'required'],
  [/^(?:É permitido|É autorizado) /iu,'permitted'],
  [/^(?:É proibido|Não é permitido|Não é autorizado) /iu,'prohibited'],
  [/^(?:It is mandatory to|It is required to) /i,'required'],
  [/^(?:It is permitted to|It is allowed to) /i,'permitted'],
  [/^(?:It is prohibited to|It is not allowed to|It is forbidden to) /i,'prohibited'],
];
function assertion(statement:string):Assertion|null{
  for(const [prefix,modality] of modalities){
    const match=prefix.exec(statement);
    if(!match)continue;
    const action=statement.slice(match[0].length).replace(/\.$/,'');
    // Restrict to a single natural-language action; quotes, expressions,
    // multiple sentences, condition syntax and markup require review.
    if(!/^[\p{L}][\p{L}\p{N} -]*$/u.test(action)||action.length>500||action.trim()!==action||/\b(?:não|not|unless|exceto|salvo)\b/iu.test(action))return null;
    return {modality,action};
  }
  return null;
}
const evidenceHash=(material:Material)=>hashContextValue({category:material.category,authority:material.authority,sources:material.sources,context:material.context});
function canonical(statement:string){const parsed=assertion(statement);return parsed?{assertion:parsed}:{literal:statement};}
const canonicalHash=(material:Material)=>hashContextValue({evidence:evidenceHash(material),statements:material.statements.map(canonical)});
const incompatible=(before:Modality,after:Modality)=>before!==after&&(before==='prohibited'||after==='prohibited');

/** Semantic relations whose meaning follows from a closed normative grammar or exact evidence. */
export function compareNormativeKnowledge(baseline:Material,observed:Material):KnowledgeSemanticComparison{
  const before=baseline.statements.map(assertion),after=observed.statements.map(assertion);
  const conflicts:NormativeRelation[]=[];
  let equivalentStatements=0;
  for(const [index,left] of before.entries()){
    if(!left)continue;
    const right=after[index];
    if(right&&left.action===right.action&&left.modality===right.modality&&baseline.statements[index]!==observed.statements[index])equivalentStatements++;
    for(const [other,right] of after.entries()){
      if(!right||left.action!==right.action||!incompatible(left.modality,right.modality))continue;
      conflicts.push({baselineStatement:index+1,observedStatement:other+1,baselineHash:hashContextText(baseline.statements[index]),observedHash:hashContextText(observed.statements[other]),modalityBefore:left.modality,modalityAfter:right.modality,actionHash:hashContextText(left.action)});
    }
  }
  const beforeKeys=baseline.statements.map(statement=>hashContextValue(canonical(statement))),afterKeys=observed.statements.map(statement=>hashContextValue(canonical(statement)));
  const unresolvedStatements=beforeKeys.filter(key=>!afterKeys.includes(key)).length+afterKeys.filter(key=>!beforeKeys.includes(key)).length;
  return {schemaVersion:1,method:'controlled-normative-assertions',baselineCanonicalHash:canonicalHash(baseline),observedCanonicalHash:canonicalHash(observed),baselineEvidenceHash:evidenceHash(baseline),observedEvidenceHash:evidenceHash(observed),equivalentStatements,conflicts,unresolvedStatements};
}

/** Only unmatched assertions are candidates for optional local semantic ranking. */
export function unmatchedSemanticStatements(baseline:Material,observed:Material):Pick<KnowledgeSemanticCandidates,'baseline'|'observed'>{
  const beforeKeys=baseline.statements.map(statement=>hashContextValue(canonical(statement))),afterKeys=observed.statements.map(statement=>hashContextValue(canonical(statement)));
  const unmatched=(statements:string[],keys:string[],other:string[])=>statements.flatMap((text,index)=>other.includes(keys[index])?[]:[{index:index+1,text,hash:hashContextText(text)}]);
  return {baseline:unmatched(baseline.statements,beforeKeys,afterKeys),observed:unmatched(observed.statements,afterKeys,beforeKeys)};
}
