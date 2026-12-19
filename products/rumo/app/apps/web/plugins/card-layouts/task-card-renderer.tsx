"use client";
import {useEffect,useState} from "react";
import {api,send} from "@/lib/api-client";
import type {CardSlotProps} from "./contract";

type TaskState={status:"open"|"completed";recurrence:string|null;due_date:string|null;next_occurrence:{generated_card_id:string|null;next_due_at:string}|null};

export function RumoTaskActions({card,onChanged}:CardSlotProps){
 const[state,setState]=useState<TaskState|null>(null);const[busy,setBusy]=useState(false);const[error,setError]=useState("");const[notice,setNotice]=useState("");
 useEffect(()=>{let active=true;void api<TaskState>(`/cards/${card.id}/tasks`).then(value=>{if(active)setState(value)}).catch(cause=>{if(active)setError((cause as Error).message)});return()=>{active=false}},[card.id]);
 async function complete(){setBusy(true);setError("");setNotice("");try{const result=await send<{status:"completed";next_card_id:string|null;next_due_at:string|null}>(`/cards/${card.id}/tasks/complete`,"POST",{expected_card_revision:card.card_revision||1});setState(current=>current?{...current,status:result.status,next_occurrence:result.next_card_id&&result.next_due_at?{generated_card_id:result.next_card_id,next_due_at:result.next_due_at}:null}:current);setNotice(result.next_card_id?"Tarefa concluída e próxima ocorrência criada.":"Tarefa concluída.");await onChanged()}catch(cause){setError((cause as Error).message)}finally{setBusy(false)}}
 return <section className="rounded-lg border border-[#dfe1e6] p-3" aria-label="Tarefa do Rumo"><h3 className="text-sm font-semibold">Tarefa</h3>{state&&<p className="mt-1 text-xs text-[#626f86]">Estado: {state.status==="completed"?"concluída":"em aberto"}{state.recurrence?` · repete ${state.recurrence}`:""}</p>}<button type="button" disabled={busy||!state||state.status==="completed"} onClick={()=>void complete()} className="mt-2 min-h-10 rounded border px-3 text-sm disabled:opacity-50">{busy?"Salvando…":state?.status==="completed"?"Tarefa concluída":"Concluir tarefa"}</button>{state?.next_occurrence?.generated_card_id&&<p className="mt-1 text-xs">Próxima ocorrência: {new Date(state.next_occurrence.next_due_at).toLocaleString("pt-BR")}</p>}{notice&&<p role="status" className="mt-1 text-xs">{notice}</p>}{error&&<p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}</section>;
}
