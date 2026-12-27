import {useEffect,useState} from 'react';
import type {Board,Card} from '../../lib/api-contract';
import {cardEvidence,type Evidence} from './card-evidence';
import catalog from './card-sources.json';

const basis={
  path:'Arquivo citado no cartão e localizado no código.',
  area:'Referência da área e do plugin associados ao cartão. Confirme se a regra específica está implementada.',
  title:'Sugestão pelo título. Confirme o vínculo com o cartão.',
};

export function CardEvidence({board,card,onOpen}:{board:Board;card:Card;onOpen?:()=>void}){
  const [result,setResult]=useState<{card:Card;board:Board;data:Evidence|null}>();
  useEffect(()=>{
    let current=true;
    void cardEvidence(board,card,catalog).then(data=>{
      if(current)setResult({board,card,data});
    }).catch(()=>{if(current)setResult({board,card,data:null})});
    return ()=>{current=false};
  },[board,card]);
  if(result?.card!==card||result.board!==board||!result.data)return null;
  const {revision,matches,stale,review}=result.data;
  if(onOpen){
    if(!matches.length)return null;
    const caption=matches[0].basis==='title'?'Revisar sugestão pelo título':matches[0].basis==='area'?'Ver referência da área':'Ver arquivo citado';
    return <button type="button" onClick={onOpen}
      className="mt-2 min-h-10 rounded px-2 text-left text-sm font-medium text-[#0052cc] hover:bg-[#e9f2ff] focus-visible:outline-2">
      Engenharia reversa · {caption} →
    </button>;
  }
  if(!matches.length&&!stale&&!card.change_impact)return <p className="mt-4 text-sm text-[#44546f]">Engenharia reversa · Sem fonte vinculada no inventário DEV desta revisão.</p>;
  return <section aria-label="Engenharia reversa" className="mt-4 rounded-lg border border-[#dcdfe4] bg-white p-4 text-sm text-[#172b4d]">
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="font-semibold">Engenharia reversa</h3>
      {(review||!matches.length)&&<span className="rounded bg-[#fff7d6] px-2 py-1 text-xs font-medium text-[#7f5f01]">Revisão necessária</span>}
    </div>
    {stale&&<p className="mt-1">Não foi possível validar a classificação original para esta revisão.</p>}
    {matches.length?<><p className="mt-1 text-[#44546f]">{basis[matches[0].basis]}</p>
      <ul className="mt-2 space-y-2">{matches.map(({source})=><li key={source.path+source.symbol}>
        <strong>{source.label}</strong>
        <code className="block text-xs leading-5 [overflow-wrap:anywhere]">{source.path} · linha {source.line} · {source.symbol}</code>
      </li>)}</ul>
      <p className="mt-2 text-xs text-[#44546f]">Código DEV · revisão Git {revision.slice(0,10)}</p></>:<p className="mt-1">Nenhuma fonte vinculada nesta revisão do inventário.</p>}
  </section>;
}
