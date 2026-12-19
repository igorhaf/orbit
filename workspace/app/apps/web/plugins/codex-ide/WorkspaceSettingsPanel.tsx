'use client';
import {useState} from 'react';
import {ArrowLeft,Check,LoaderCircle,Save,Sparkles} from 'lucide-react';
import {send} from '@/lib/api-client';

type Proposal={summary:string;patch:Record<string,unknown>;expectedHash:string|null;logicalPath:string;before:Record<string,unknown>};
export function WorkspaceSettingsPanel({projectId,projectName,model,effort,onBack}:{projectId:string;projectName:string;model:string;effort:string;onBack:()=>void}){
 const [instruction,setInstruction]=useState(''),[proposal,setProposal]=useState<Proposal|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const propose=async()=>{setBusy(true);setError('');setMessage('');setProposal(null);try{const result=await send<Proposal>(`/codex-ide/projects/${encodeURIComponent(projectId)}/settings/proposal`,'POST',{instruction,model,effort});setProposal(result)}catch(e){setError((e as Error).message)}finally{setBusy(false)}};
 const apply=async()=>{if(!proposal)return;setBusy(true);setError('');try{const result=await send<{ok:boolean;logicalPath:string}>(`/codex-ide/projects/${encodeURIComponent(projectId)}/settings`,'POST',{expectedHash:proposal.expectedHash,patch:proposal.patch});setProposal(null);setInstruction('');setMessage(`Configurações aplicadas em ${result.logicalPath}.`)}catch(e){setError((e as Error).message)}finally{setBusy(false)}};
 return <section className="ci-workspace-settings" aria-label="Configurações do workspace">
  <header><button className="ci-icon" onClick={onBack} aria-label="Voltar ao Codex"><ArrowLeft size={17}/></button><div><strong>Configurações do projeto</strong><small>{projectName}</small></div></header>
  <p>Descreva em linguagem natural como quer configurar este projeto. A IA prepara uma proposta; nada será salvo até você aplicar.</p>
  <label htmlFor="ci-settings-instruction">O que deseja mudar?</label>
  <textarea id="ci-settings-instruction" value={instruction} onChange={event=>setInstruction(event.target.value)} placeholder="Ex.: use os agentes X e Y e inclua as regras de revisão nos contextos padrão." maxLength={8000}/>
  <button className="ci-settings-propose" disabled={busy||!instruction.trim()} onClick={()=>void propose()}>{busy?<LoaderCircle className="ci-settings-spin" size={16}/>:<Sparkles size={16}/>} Gerar proposta</button>
  {error&&<p className="ci-error" role="alert">{error}</p>}{message&&<p className="ci-settings-success"><Check size={15}/>{message}</p>}
  {proposal&&<article className="ci-settings-proposal"><small>Arquivo: <code>{proposal.logicalPath}</code></small><h3>Proposta da IA</h3><p>{proposal.summary}</p><details><summary>Ver valores sugeridos</summary><pre>{JSON.stringify(proposal.patch,null,2)}</pre></details><details><summary>Configuração atual</summary><pre>{JSON.stringify(proposal.before,null,2)}</pre></details><button className="ci-settings-apply" disabled={busy} onClick={()=>void apply()}><Save size={15}/> Aplicar alterações</button><button className="ci-settings-cancel" disabled={busy} onClick={()=>setProposal(null)}>Descartar proposta</button></article>}
 </section>;
}
