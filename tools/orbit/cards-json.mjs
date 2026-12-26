import {readFileSync} from 'node:fs';
import {canonical,digest,envelope,validateEnvelope} from './ucs-contract.mjs';
import {git as runGit,hash,cardCommitMessage} from './generation-baseline.mjs';
import {recordChange} from './ucs-ledger.mjs';
import {executionTreeDiff} from './execution-tree-diff.mjs';

export const cardsJsonDDL=readFileSync(new URL('./cards-json.sql',import.meta.url),'utf8');
const sha=/^[0-9a-f]{64}$/;
const gitId=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const branchRef=/^refs\/heads\/[a-zA-Z0-9][a-zA-Z0-9/_-]*$/;
const privateLimit=4*1024*1024;
const runFields=new Set(['provider','connectionId','model','effort','speed','agent','collaborators',
  'economics','policies','startedAt','finishedAt','metrics','context','prompt','decisions',
  'relatedCards','rules','knowledge','architecture','versions','tests','outputs','errors','checkpoint','deployment']);
const capturedItems=new Set(['agent_message','command_execution','mcp_tool_call','web_search','file_change']);
const signalTypes=new Set(['turn.started','turn.completed','turn.failed','error']);

function captureCodex(lines,authorize){
  let omitted=0;
  const records=[];
  if(typeof lines!=='string'||Buffer.byteLength(lines)>privateLimit)throw new Error('EVR event budget exceeded');
  for(const line of lines.split(/\r?\n/)){
    if(!line.trim())continue;
    const event=JSON.parse(line);
    // Deny unknown event kinds and strip session IDs and reasoning at the source.
    const eligible=signalTypes.has(event?.type) ||
      (event?.type==='item.completed'||event?.type==='item/completed')&&capturedItems.has(event.item?.type);
    if(!eligible || !authorize(event)){
      omitted++;
      continue;
    }
    records.push(line);
  }
  return {protocol:'codex-cli-ndjson/1',records,omitted};
}

function commitMessage(body){
  const {scope,payload}=body;
  if(body.type!=='cards.evr'||body.approval!=='approved'||payload.status!=='completed'||!payload.changed||!payload.diffComplete)throw new Error('EVR cannot identify a code commit');
  const {subject,body:trailers}=cardCommitMessage({cardId:payload.card.id,cardCode:null,
    revision:payload.card.version,executionId:payload.executionId,projectId:scope.projectId,
    repositoryId:scope.repositoryId,baseline:payload.baseline},'Atualização de engenharia');
  return {subject,trailers:trailers+'\nOrbit-EVR: '+body.hash};
}

// Install and call only from an eligible trusted host. No public API, automatic
// registration in Cards Base or implicit authority from JSON supplied by users.
export function cardsJson({pool,root,scope,enabled,authorize}){
  scope=Object.freeze({...scope});
  if(enabled!==true||scope.environment!=='dev'||scope.runtimeId==='shared'||
    !uuid.test(scope.projectId)||!uuid.test(scope.repositoryId)||typeof authorize!=='function')
    throw new Error('Cards JSON requires an authorized DEV development scope');
  const git=(...args)=>runGit(root,...args);
  const check=(operation,request)=>authorize({operation,scope,request})===true;
  const allowed=(operation,request)=>{
    if(!check(operation,request))throw new Error('Cards JSON authorization denied');
  };
  const validCard=card=>{
    if(!uuid.test(card?.id)||!Number.isSafeInteger(card.version)||card.version<1)
      throw new Error('Invalid Card revision');
    return {id:card.id,version:card.version};
  };
  async function store(type,identity,payload,privateValue,metadata,binding){
    const raw=Buffer.from(canonical(privateValue));
    if(raw.length>privateLimit)throw new Error('EVR private artifact budget exceeded');
    const id=digest(identity);
    const body=envelope({scope,id,version:1,origin:{producer:scope.runtimeId,source:'cards-json'},
      ...Object.fromEntries(['approval','authority','dependencies','observedAt','expiresAt','visibility'].map(key=>[key,metadata[key]]))},
    type,{...payload,blob:{key:id,hash:hash(raw),bytes:raw.length}});
    const receipt=await recordChange(pool,{eventId:id,item:body,expectedVersion:0,
      authorize:item=>check('publish-metadata',item),
      mutate:async db=>{
        await binding(db);
        await db.query('INSERT INTO orbit_ucs.cards_json_private(digest,content,content_hash) VALUES($1,$2,$3)',
          [body.hash,raw,body.payload.blob.hash]);
      }});
    return {body,...receipt};
  }
  async function read(bodyHash,includePrivate=false){
    if(!sha.test(bodyHash))throw new Error('Invalid artifact reference');
    const {rows:[row]}=await pool.query("SELECT body FROM orbit_ucs.artifacts WHERE digest=$1 AND body->'scope'=$2::jsonb "+
      "AND body->>'type' IN ('cards.snapshot','cards.evr')",[bodyHash,canonical(scope)]);
    if(!row)throw new Error('Unavailable Cards JSON artifact');
    const body=validateEnvelope(row.body);
    allowed('read-metadata',body);
    if(!includePrivate)return {body};
    allowed('read-private',body);
    const {rows:[stored]}=await pool.query('SELECT content FROM orbit_ucs.cards_json_private WHERE digest=$1',[bodyHash]);
    if(!stored||stored.content.length!==body.payload.blob.bytes||hash(stored.content)!==body.payload.blob.hash)
      throw new Error('Private artifact unavailable or damaged');
    return {body,content:JSON.parse(stored.content.toString('utf8'))};
  }
  return {
    async snapshot({card,metadata}){
      card=validCard(card);
      allowed('snapshot',card);
      const {rows:[row]}=await pool.query(
        "SELECT snapshot,content_hash,encode(sha256(convert_to(snapshot::text,'UTF8')),'hex') AS actual "+
        'FROM card_revisions WHERE card_id=$1 AND revision=$2',[card.id,card.version]);
      if(!row||row.content_hash!==row.actual)throw new Error('Card revision missing or damaged');
      return store('cards.snapshot',{card}, {card,sourceHash:row.actual},row.snapshot,metadata,async db=>{
        const {rowCount}=await db.query('SELECT 1 FROM card_revisions WHERE card_id=$1 AND revision=$2 AND content_hash=$3',
          [card.id,card.version,row.actual]);
        if(rowCount!==1)throw new Error('Card revision changed');
      });
    },
    async execution({card,executionId,attempt,baseline,tree,status,snapshotHash,contextHash,detail,ndjson,metadata}){
      card=validCard(card);
      if(!uuid.test(executionId)||!Number.isSafeInteger(attempt)||attempt<1||
        !gitId.test(baseline)||!gitId.test(tree)||!sha.test(contextHash))throw new Error('Invalid execution binding');
      const identity={card,executionId,attempt};
      allowed('record-execution',{...identity,baseline,tree,contextHash});
      const {body:snapshot}=await read(snapshotHash);
      if(snapshot.type!=='cards.snapshot'||canonical(snapshot.payload.card)!==canonical(card))
        throw new Error('Execution and snapshot disagree');
      // The host verifies the approved manifest and its scope against its run
      // before granting record-execution. Persist the exact delivered receipt.
      if(!detail?.context||digest(detail.context)!==contextHash)throw new Error('Execution context mismatch');
      if(git('rev-parse','--verify',baseline+'^{commit}')!==baseline||git('cat-file','-t',tree)!=='tree')
        throw new Error('Expected pinned Git objects');
      const diff=executionTreeDiff(git,baseline,tree,path=>check('capture-path',{...identity,path}));
      const privateDetail=Object.fromEntries(Object.entries(detail)
        .filter(([key,value])=>runFields.has(key)&&check('capture-field',{...identity,key,value})));
      if(!Object.hasOwn(privateDetail,'context'))throw new Error('Context capture not authorized');
      const capture=captureCodex(ndjson,event=>check('capture-event',{...identity,event}));
      return store('cards.evr',{executionId,attempt},{...identity,baseline,tree,status,changed:diff.changed,diffComplete:diff.excluded===0,snapshotHash,contextHash},
        {detail:privateDetail,diff,capture,omittedFields:Object.keys(detail).length-Object.keys(privateDetail).length},
        metadata,async db=>{
          await db.query("INSERT INTO orbit_ucs.cards_json_execution(scope,execution_id,card_id,card_revision) "+
            "VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",[canonical(scope),executionId,card.id,card.version]);
          const {rows:[bound]}=await db.query("SELECT card_id,card_revision FROM orbit_ucs.cards_json_execution "+
            "WHERE scope=$1 AND execution_id=$2",[canonical(scope),executionId]);
          if(bound?.card_id!==card.id||bound.card_revision!==card.version)
            throw new Error('Execution already bound to another Card revision');
        });
    },
    read,
    async snapshotDiff(beforeHash,afterHash){
      const before=await read(beforeHash,true),after=await read(afterHash,true);
      const left=before.body.payload.card,right=after.body.payload.card;
      if(before.body.type!=='cards.snapshot'||after.body.type!=='cards.snapshot'||
        left.id!==right.id||left.version>right.version)throw new Error('Incompatible Card snapshots');
      const keys=[...new Set([...Object.keys(before.content),...Object.keys(after.content)])].sort();
      const changes=keys.flatMap(field=>{
        const previous=before.content[field],next=after.content[field];
        if(previous!==undefined&&next!==undefined&&canonical(previous)===canonical(next))return [];
        return [{field,before:previous,after:next}];
      });
      return {cardId:left.id,before:left.version,after:right.version,changes};
    },
    async history(cardId){
      if(!uuid.test(cardId))throw new Error('Invalid Card ID');
      allowed('history',{id:cardId});
      const {rows}=await pool.query("SELECT body FROM orbit_ucs.artifacts WHERE body->'scope'=$1::jsonb "+
        "AND body->>'type' IN ('cards.snapshot','cards.evr') AND body#>>'{payload,card,id}'=$2 "+
        "ORDER BY (body#>>'{payload,card,version}')::int,body->>'type' DESC,body#>>'{payload,executionId}',"+
        "(body#>>'{payload,attempt}')::int LIMIT 513",[canonical(scope),cardId]);
      if(rows.length>512)throw new Error('History exceeds inspection budget');
      return rows.map(({body})=>validateEnvelope(body)).filter(body=>check('read-metadata',body));
    },
    async codeMessage(receiptHash){
      const {body}=await read(receiptHash);
      allowed('link-commit',body);
      return commitMessage(body);
    },
    rebuild({metadataRepository,ref,cardId}){
      if(!branchRef.test(ref)||!uuid.test(cardId))throw new Error('Invalid history selector');
      allowed('rebuild',{ref,cardId,metadataRepository});
      const refs=runGit(metadataRepository,'for-each-ref','--count=4097','--format=%(refname)','refs/tags/orbit-ucs')
        .split('\n').filter(Boolean);
      if(refs.length>4096)throw new Error('Git history exceeds inspection budget');
      // Read commit objects in one pass. Object IDs, parent and tree are
      // compared before parsing any matching trailer or accepting a link.
      const rows=git('log','--max-count=4097','-z','--format=%H%x00%P%x00%T%x00%B',ref).split('\0');
      if(rows.at(-1)==='')rows.pop();
      if(rows.length>4096*4)throw new Error('Git history exceeds inspection budget');
      const byReceipt=new Map();
      for(let i=0;i<rows.length;i+=4){
        const [commit,parent,tree,message]=rows.slice(i,i+4);
        if(!gitId.test(commit)||!message)throw new Error('Invalid commit history');
        const matches=[...message.matchAll(/^Orbit-EVR: ([0-9a-f]{64})$/gm)];
        for(const [,receipt] of matches){
          const candidates=byReceipt.get(receipt)??[];
          candidates.push({commit,parent,tree,message});
          byReceipt.set(receipt,candidates);
        }
      }
      const result=[];
      for(const tag of refs){
        const body=validateEnvelope(JSON.parse(runGit(metadataRepository,'show',tag+':envelope.json')));
        if(!['cards.evr','cards.snapshot'].includes(body.type)||body.approval!=='approved'||
          canonical(body.scope)!==canonical(scope)||body.payload.card.id!==cardId||!check('read-metadata',body))continue;
        const stream=digest({scope,type:body.type,id:body.id});
        if(tag!=='refs/tags/orbit-ucs/'+stream+'/'+body.version)throw new Error('Invalid metadata tag');
        const candidates=byReceipt.get(body.hash)??[];
        if(candidates.length>1)throw new Error('Ambiguous EVR commit');
        const link=candidates[0];
        if(link){
          const {subject,trailers}=commitMessage(body);
          if(link.parent!==body.payload.baseline||link.tree!==body.payload.tree||
            link.message.trimEnd()!==subject+'\n\n'+trailers)throw new Error('EVR commit mismatch');
        }
        result.push({type:body.type,receipt:body.hash,cardVersion:body.payload.card.version,
          attempt:body.payload.attempt??null,status:body.payload.status??null,tag,commit:link?.commit??null});
      }
      return result.sort((a,b)=>a.cardVersion-b.cardVersion||a.type.localeCompare(b.type)||(a.attempt??0)-(b.attempt??0)||
        a.receipt.localeCompare(b.receipt));
    }
  };
}
