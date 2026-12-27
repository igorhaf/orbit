import {LockKeyhole} from 'lucide-react';
import type {Board} from '@/lib/api-contract';

const names=new Map([['core','Core'],['forge','Forge'],['workspace','Workspace']]);

export function BoardPromotion({board,summary,detail}:{board:Board;summary?:boolean;detail?:boolean}){
  if(board.is_inbox||board.is_collection||!board.project_environment_id)return null;
  const status=board.promotion;
  if(!status)return summary||detail?<span className="text-xs">Promoção sem verificação</span>:null;
  const changes=status.stages.filter(stage=>stage.changed);
  const blocked=changes.filter(stage=>stage.waiting.length);
  const checked='Verificação de '+new Date(status.checkedAt).toLocaleString('pt-BR');
  if(!blocked.length){
    if(!summary)return null;
    return <span title={checked} className="text-xs text-slate-600">{changes.length?
      'Pendente para '+changes.map(s=>s.to==='hom'?'HOM':'PROD').join(' e '):'Mesma revisão nas três etapas'}</span>;
  }
  const reason=blocked.map(s=>`${s.to==='hom'?'Homologação':'Produção'} aguarda ${s.waiting.map(id=>names.get(id)).join(', ')}.`).join(' ');
  const label='Travado para '+blocked.map(s=>s.to==='hom'?'HOM':'PROD').join(' e ');
  return <span className="inline-flex min-w-0 flex-wrap items-center gap-1 rounded-md bg-[#fff1c2] px-2 py-1 text-xs font-semibold leading-5 text-[#713e03]"
    title={reason+' '+checked}>
    <LockKeyhole size={13} aria-hidden="true"/>{label}
    {detail&&<span className="font-normal">{reason} <span className="text-[11px]">{checked}</span></span>}
  </span>;
}
