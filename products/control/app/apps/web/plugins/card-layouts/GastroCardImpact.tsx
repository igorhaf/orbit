'use client';
import {useCallback,useEffect,useState} from 'react';
import {api,send} from '@/lib/api';

type Component={id:string;label:string};
type Plugin={id:string;name:string;version:string};
type Impact={impact_revision:number;component_ids:string[];core_affected:boolean;core_version:string|null;plugin_ids:string[];plugin_versions:Record<string,string>;classification_source:'manual'|'ai';rationale:string|null;confidence:number|null;updated_at:string};
type ImpactRevision={revision:number;snapshot:{component_ids:string[];core_affected:boolean;core_version:string|null;plugin_ids:string[];plugin_versions:Record<string,string>;classification_source:'manual'|'ai';rationale:string|null;confidence:number|null;updated_by:string|null};content_hash:string;created_at:string};
type State={current:Impact|null;history:ImpactRevision[];components:Component[];coreVersion:string;plugins:Plugin[]};
const gastroBoardId='6f858652-d753-4819-88a6-f3165dc6e8ad';

export function GastroCardImpact({cardId,boardId}:{cardId:string;boardId:string}){
 const [state,setState]=useState<State|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const load=useCallback(()=>api<State>(`/cards/${cardId}/impact`).then(setState).catch(reason=>setError((reason as Error).message)),[cardId]);
 useEffect(()=>{if(boardId===gastroBoardId)void load()},[boardId,load]);
 if(boardId!==gastroBoardId||!state)return null;
 const current=state.current;
 async function save(next:Partial<Pick<Impact,'component_ids'|'core_affected'|'plugin_ids'>>){
  setBusy(true);setError('');
  try{const body={componentIds:next.component_ids??current?.component_ids??[],coreAffected:next.core_affected??current?.core_affected??false,pluginIds:next.plugin_ids??current?.plugin_ids??[],rationale:null,expectedImpactRevision:current?.impact_revision??0};setState(await send<State>(`/cards/${cardId}/impact`,'PATCH',body));window.dispatchEvent(new Event('data:changed'))}
  catch(reason){setError((reason as Error).message)}finally{setBusy(false)}
 }
 const componentIds=current?.component_ids||[],pluginIds=current?.plugin_ids||[];
 return <details className="mb-5 rounded-lg border border-[#c7d7e2] bg-[#f8fbfd] p-3" data-testid="card-change-impact">
  <summary className="min-h-11 cursor-pointer text-sm font-semibold">Impacto e versionamento · {current?`v${current.impact_revision}`:'classificar'}</summary>
  <p className="mt-1 text-xs text-[#626f86]">Classificação {current?.classification_source==='manual'?'manual':'sugerida pela IA'}; listas de trabalho permanecem separadas das áreas afetadas. Plugins e versões são conferidos pelo catálogo do Forge.</p>
  <fieldset disabled={busy} className="mt-3 space-y-3">
   <p className="text-xs font-semibold">Componentes da Gastro</p>
   <div className="grid gap-2 sm:grid-cols-2">{state.components.map(component=><label key={component.id} className="flex min-h-10 items-center gap-2 rounded border border-[#dfe1e6] bg-white px-2 text-sm"><input type="checkbox" checked={componentIds.includes(component.id)} onChange={event=>void save({component_ids:event.target.checked?[...componentIds,component.id]:componentIds.filter(id=>id!==component.id)})}/>{component.label}</label>)}</div>
   <p className="pt-2 text-xs font-semibold">Superfícies versionadas</p>
   <label className="flex min-h-10 items-center gap-2 rounded border border-[#dfe1e6] bg-white px-2 text-sm"><input type="checkbox" checked={current?.core_affected||false} onChange={event=>void save({core_affected:event.target.checked})}/>Orbit Core <small className="text-[#626f86]">v{current?.core_version||state.coreVersion}</small></label>
   <div className="grid gap-2 sm:grid-cols-2">{state.plugins.map(plugin=><label key={plugin.id} className="flex min-h-10 items-center gap-2 rounded border border-[#dfe1e6] bg-white px-2 text-sm"><input type="checkbox" checked={pluginIds.includes(plugin.id)} onChange={event=>void save({plugin_ids:event.target.checked?[...pluginIds,plugin.id]:pluginIds.filter(id=>id!==plugin.id)})}/><span className="min-w-0">{plugin.name}<small className="ml-1 text-[#626f86]">v{plugin.version}</small></span></label>)}</div>
  </fieldset>
  {current?.rationale&&<p className="mt-3 rounded bg-white p-2 text-xs text-[#44546f]">Critério da IA: {current.rationale}</p>}
  {state.history.length>1&&<details className="mt-3 rounded border border-[#dfe1e6] bg-white p-2"><summary className="min-h-10 cursor-pointer text-xs font-semibold">Histórico de impacto · {state.history.length} revisões</summary><ol className="mt-2 space-y-2">{state.history.map(item=><li key={item.revision} className="border-t border-[#f1f2f4] pt-2 text-xs"><b>v{item.revision}</b> · {item.snapshot.classification_source==='manual'?'manual':'IA'} · {new Date(item.created_at).toLocaleString('pt-BR')}<span className="mt-1 block text-[#626f86]">{(item.snapshot.component_ids||[]).map(id=>state.components.find(component=>component.id===id)?.label||id).join(', ')||'Sem componente'} · {item.snapshot.core_affected?`Core v${item.snapshot.core_version||'?'} · `:''}{(item.snapshot.plugin_ids||[]).map(id=>`${id} ${item.snapshot.plugin_versions?.[id]?`v${item.snapshot.plugin_versions[id]}`:''}`).join(', ')||'sem plugins'}</span></li>)}</ol></details>}
  {error&&<p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
 </details>;
}
