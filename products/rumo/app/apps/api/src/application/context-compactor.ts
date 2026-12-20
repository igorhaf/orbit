import {compileContext,type ContextCompilerInput,type ContextCompilationResult,type ContextCompactionChoice,type ContextCompactionRange} from '../execution/context-compiler';
import {hashContextText,hashContextValue,type ContextManifest} from '../execution/context-manifest';
import type {KnowledgeLexicalEngine,SemanticRanker} from '../ports/knowledge-lexical-engine';

const algorithm='orbit-context-compactor/1';
const maximumDocuments=16,maximumChunks=32,maximumRanges=6,maximumSemanticCandidates=16;
const digestPattern=/^[a-f0-9]{64}$/;
type Candidate={id:string;blockId:string;sourceId:string;originalHash:string;range:ContextCompactionRange;text:string};
type RankedCandidate={id:string;score:number};
type SemanticReceipt={model:string;eligibleHash:string;status:'matched'|'no_match'|'unavailable'|'provider_error';rows:RankedCandidate[]};
export type ContextCompactionCapture={schemaVersion:1;algorithm:typeof algorithm;queryHash:string;baselineFingerprint:string;lexicalFingerprint:string;semantic?:SemanticReceipt};
export type CompactionOptions={captured?:ContextCompactionCapture|null;semanticSourceIds?:ReadonlySet<string>;ranker?:SemanticRanker;authorizeSemantic?:(sourceIds:string[])=>Promise<void>};

/** Legacy manifests keep their original compilation. A captured selection never
 * invokes the semantic provider during replay. */
export function contextCompactionForManifest(manifest:ContextManifest|null|undefined):ContextCompactionCapture|null{
  const value=manifest?.configuration.contextCompaction;
  if(value===undefined)return null;
  if(!value||typeof value!=='object'||Array.isArray(value)||value.schemaVersion!==1||value.algorithm!==algorithm||![value.queryHash,value.baselineFingerprint,value.lexicalFingerprint].every(hash=>typeof hash==='string'&&digestPattern.test(hash)))throw new Error('Captura de compactação inválida.');
  return value as unknown as ContextCompactionCapture;
}

/** The compiler has already excluded mandatory/dependent material. Only omitted
 * optional knowledge documents with no other delivered body are eligible. */
function candidatesFor(lexicalEngine:KnowledgeLexicalEngine,input:ContextCompilerInput,result:ContextCompilationResult):Candidate[]{
  const omitted=new Set(result.decisions.filter(decision=>decision.state==='omitted'&&['context_budget','optional_resource_or_category_budget'].includes(decision.reason)).map(decision=>decision.blockId));
  const delivered=new Set(result.decisions.filter(decision=>decision.state!=='omitted').flatMap(decision=>decision.sourceIds));
  const sources=new Map(input.sources.map(source=>[source.id,source]));
  return input.blocks.filter(block=>{
    const source=block.sourceIds.length===1?sources.get(block.sourceIds[0]):undefined;
    return omitted.has(block.id)&&!block.required&&block.section==='dependencies'&&block.kind!=='structured'&&source?.type==='knowledge'&&source.origin==='project_document'&&source.trust==='documental'&&!delivered.has(source.id);
  }).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,maximumDocuments).flatMap(block=>{
    const originalHash=hashContextText(block.text),sourceId=block.sourceIds[0];
    return lexicalEngine.chunkLexical(block.text,{maxBytes:1200,maxChunks:maximumChunks}).chunks.filter(chunk=>chunk.kind==='paragraph').map(chunk=>{
      const range={start:chunk.startOffset,end:chunk.endOffset,hash:hashContextText(chunk.text)};
      return {id:hashContextValue({blockId:block.id,sourceId,originalHash,range}),blockId:block.id,sourceId,originalHash,range,text:chunk.text};
    });
  });
}

function choicesFor(candidates:Candidate[],method:ContextCompactionChoice['method']):ContextCompactionChoice[]{
  const grouped=new Map<string,ContextCompactionChoice>();
  for(const candidate of candidates){
    const choice=grouped.get(candidate.blockId)??{blockId:candidate.blockId,originalHash:candidate.originalHash,method,ranges:[]};
    if(choice.ranges.length<maximumRanges)choice.ranges.push(candidate.range);
    grouped.set(candidate.blockId,choice);
  }
  return [...grouped.values()];
}

function validatedRows(rows:unknown,eligible:Candidate[]):rows is RankedCandidate[]{
  if(!Array.isArray(rows)||rows.length>maximumRanges)return false;
  const ids=new Set(eligible.map(candidate=>candidate.id)),seen=new Set<string>();
  for(const row of rows){
    if(!row||typeof row.id!=='string'||!ids.has(row.id)||seen.has(row.id)||!Number.isFinite(row.score)||row.score<0||row.score>1)return false;
    seen.add(row.id);
  }
  return true;
}

/** First use the ordinary compiler, then exact lexical excerpts, then optional
 * semantic ranking of authorized whole paragraphs that still fit. The selected
 * material remains source text, with hashes and positions instead of summaries. */
export async function compileWithCompaction(lexicalEngine:KnowledgeLexicalEngine,input:ContextCompilerInput,query:string,options:CompactionOptions={}):Promise<{compilation:ContextCompilationResult;capture?:ContextCompactionCapture}>{
  const baseline=compileContext(input),captured=options.captured;
  if(captured===null)return {compilation:baseline};
  const queryHash=hashContextText(query);
  if(captured&&(captured.queryHash!==queryHash||captured.baselineFingerprint!==baseline.fingerprint))throw new Error('A baseline da compactação mudou; reconciliação necessária.');
  if(baseline.status!=='ready'||!query.trim())return {compilation:baseline};
  const candidates=candidatesFor(lexicalEngine,input,baseline);
  const lexicalChoices=choicesFor(lexicalEngine.rankLexical(query,candidates,{tieBreak:(a,b)=>a.id.localeCompare(b.id)}).map(row=>row.document),'lexical');
  const lexical=lexicalChoices.length?compileContext({...input,compactionChoices:lexicalChoices}):baseline;
  if(captured&&captured.lexicalFingerprint!==lexical.fingerprint)throw new Error('A compactação lexical capturada mudou.');
  const capture:ContextCompactionCapture={schemaVersion:1,algorithm,queryHash,baselineFingerprint:baseline.fingerprint,lexicalFingerprint:lexical.fingerprint};
  if((captured&&!captured.semantic)||!options.ranker||!options.semanticSourceIds?.size){
    if(captured?.semantic)throw new Error('A autorização da compactação semântica capturada mudou.');
    return lexical.compactions?.length?{compilation:lexical,capture}:{compilation:lexical};
  }
  const stillOmitted=new Set(lexical.decisions.filter(decision=>decision.state==='omitted').map(decision=>decision.blockId));
  const remaining=candidates.filter(candidate=>stillOmitted.has(candidate.blockId)&&options.semanticSourceIds!.has(candidate.sourceId)).slice(0,maximumSemanticCandidates);
  // Preserve effective lexical ranges; remove unsuccessful choices. Use the pure
  // compiler as a fit probe before requesting any semantic ranking.
  const acceptedLexical=lexical.compactions??[];
  const probe=remaining.length?compileContext({...input,compactionChoices:[...acceptedLexical,...choicesFor(remaining,'semantic')]}):lexical;
  if(!probe.compactions?.some(choice=>choice.method==='semantic')){
    if(captured?.semantic)throw new Error('O corpus elegível da compactação semântica mudou.');
    return lexical.compactions?.length?{compilation:lexical,capture}:{compilation:lexical};
  }
  const eligibleHash=hashContextValue(remaining.map(candidate=>candidate.id));
  const authorizedSources=[...new Set(remaining.map(candidate=>candidate.sourceId))];
  await options.authorizeSemantic?.(authorizedSources);
  let semantic:SemanticReceipt;
  if(captured?.semantic){
    semantic=captured.semantic;
    if(semantic.model!==options.ranker.model||semantic.eligibleHash!==eligibleHash||!['matched','no_match','unavailable','provider_error'].includes(semantic.status)||!validatedRows(semantic.rows,remaining)||(semantic.status==='matched')!==Boolean(semantic.rows.length))throw new Error('Captura de compactação semântica incompatível.');
  }else{
    let status:SemanticReceipt['status']='unavailable',rows:RankedCandidate[]=[];
    try{
      const ranked=await options.ranker.rank(query,remaining.map(({id,text})=>({id,text})));
      if(ranked!==null){if(!validatedRows(ranked,remaining))throw new Error('Classificação semântica inválida.');rows=ranked;status=rows.length?'matched':'no_match';}
    }catch{status='provider_error';}
    semantic={model:options.ranker.model,eligibleHash,status,rows};
  }
  await options.authorizeSemantic?.(authorizedSources);
  const byId=new Map(remaining.map(candidate=>[candidate.id,candidate]));
  const semanticChoices=choicesFor(semantic.rows.map(row=>byId.get(row.id)!),'semantic');
  const compilation=semanticChoices.length?compileContext({...input,compactionChoices:[...acceptedLexical,...semanticChoices]}):lexical;
  return {compilation,capture:{...capture,semantic}};
}
