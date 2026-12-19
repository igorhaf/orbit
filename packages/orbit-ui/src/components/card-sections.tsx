'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api-client';
import type { Board, Card, CardExtensions } from '@/lib/api-contract';
import { CardChecklists } from './card-checklists';
import { CardCustomFields } from './card-custom-fields';
import {CardPluginSlot} from '@/plugins/card-layouts/CardSlot';
import { CardContexts } from './card-contexts';

export function CardChecklistSection({card,board,onChanged,priorityShortcut=false}: {card:Card;board:Board;onChanged:()=>Promise<void>;priorityShortcut?:boolean}){
  const [data,setData]=useState<CardExtensions|null>(null);
  const [error,setError]=useState('');
  const load=useCallback(async()=>setData(await api<CardExtensions>('/cards/'+card.id+'/extensions')),[card.id]);
  useEffect(()=>{api<CardExtensions>('/cards/'+card.id+'/extensions').then(setData).catch(error=>setError((error as Error).message))},[card.id]);
  useEffect(()=>{const refresh=(event:Event)=>{if((event as CustomEvent<string>).detail===card.id)void load().catch(error=>setError((error as Error).message))};window.addEventListener('orbit:card-details-changed',refresh);return()=>window.removeEventListener('orbit:card-details-changed',refresh)},[card.id,load]);
  async function mutate(action:()=>Promise<unknown>){try{await action();await Promise.all([load(),onChanged()]);setError('')}catch(error){setError((error as Error).message)}}
  return <div className="space-y-7">{error&&<p role="alert" className="rounded bg-[#ffebe6] p-2 text-sm text-[#ae2a19]">{error}</p>}{data&&<><CardChecklists card={card} board={board} groups={data.checklists} mutate={mutate}/><CardCustomFields card={card} board={board} values={data.values} mutate={mutate} priorityShortcut={priorityShortcut}/></>}</div>;
}

export function CardSections({card,board,onChanged,gitEnabled=true,developmentTemplateEnabled=false}: {card:Card;board:Board;onChanged:()=>Promise<void>;gitEnabled?:boolean;developmentTemplateEnabled?:boolean}){
  return <div className="space-y-7"><CardPluginSlot slot="development.template" slots={developmentTemplateEnabled?["development.template"]:[]} card={card} board={board} onChanged={onChanged}/><CardPluginSlot slot="development.git" slots={gitEnabled?["development.git"]:[]} card={card} board={board} onChanged={onChanged}/><CardContexts key={`contexts:${card.id}`} card={card} board={board} onChanged={onChanged}/></div>;
}
