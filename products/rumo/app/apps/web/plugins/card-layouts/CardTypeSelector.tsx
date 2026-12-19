"use client";
import {useEffect,useState} from 'react';
import {api,send} from '@/lib/api-client';

type TypeState={types:Array<{id:string;name:string}>;requiresSelection:boolean;currentTypeId:string|null};
export function CardTypeSelector({cardId,onChanged}:{cardId:string;onChanged:()=>void|Promise<void>}){
 const [state,setState]=useState<TypeState|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;void api<TypeState>(`/cards/${cardId}/type`).then(value=>{if(active)setState(value)}).catch(reason=>{if(active)setError((reason as Error).message)});return()=>{active=false}},[cardId]);
 if(!state)return error?<p role="alert" className="mb-3 text-xs text-[#ae2a19]">{error}</p>:null;
 const current=state.types.find(type=>type.id===state.currentTypeId);
 return <div className="mb-4 rounded-lg border border-[#dfe1e6] p-3"><div className="mb-2 flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold">Tipo de cartão</span><span className={`rounded-full px-2 py-1 text-xs font-semibold ${state.currentTypeId==='business-management'?'bg-[#fff4e5] text-[#974f0c]':state.currentTypeId==='software-development'?'bg-[#e9f2ff] text-[#0747a6]':'bg-[#f1f2f4] text-[#626f86]'}`}>{current?.name||'Sem classificação'}</span></div>{state.requiresSelection&&<label className="block text-sm font-semibold">Alterar tipo<select aria-label="Tipo de cartão" value={state.currentTypeId||''} disabled={busy} onChange={event=>{const typeId=event.target.value;if(!typeId)return;setBusy(true);void send<TypeState>(`/cards/${cardId}/type`,'PATCH',{typeId}).then(value=>{setState(value);return onChanged()}).catch(reason=>setError((reason as Error).message)).finally(()=>setBusy(false))}} className="mt-1 min-h-11 w-full rounded-lg border border-[#8590a2] bg-white px-3 font-normal"><option value="">Escolha um tipo</option>{state.types.map(type=><option key={type.id} value={type.id}>{type.name}</option>)}</select></label>}{error&&<p role="alert" className="mt-2 text-xs text-[#ae2a19]">{error}</p>}</div>;
}
