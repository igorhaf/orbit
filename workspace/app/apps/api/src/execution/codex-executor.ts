import {currentIsolatedExecution,assertIsolatedExecutionRoot,isolatedCodexPolicy,isolatedProcessEnvironment,assertIsolatedExecutionDirectory} from './isolated-execution-policy';
import {spawnProviderProcess} from './provider-process';
import type {ProviderProcessObserver} from '../ports/provider-process-observation';
import {currentWorkspaceWriteLease,assertWorkspaceWriteCoverage} from './workspace-coordinator';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {basename,join} from 'node:path';
import {tmpdir} from 'node:os';
import {Executor,ExecutionInput} from './types';
import {redact} from './security';
import {prepareOrbitCodexHome} from '../codex-home';
import {prepareContextDelivery,codexExecutionEnvelope} from './context-delivery';
import {CodexMcpDiagnostics,prepareCodexContextBridge} from './codex-context-bridge';
import {TokenBudgetTracker,validateTokenBudget} from './token-budget';
import {managedCodexAgentArgs} from './runtime-code-policy';

// Adapter-specific process details never enter the Card domain or UI.
export const codexExecutionArgs=(isolated:boolean,writable:boolean,workingDirectory:string,output:string,model?:string,mcpConfig?:string)=>{
  if(model!==undefined&&!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(model))throw new Error('Modelo Codex inválido.');
  const policy = isolated ? isolatedCodexPolicy(writable) : ['--disable','plugins','--ignore-user-config',
    ...(writable ? ['--dangerously-bypass-approvals-and-sandbox'] : ['--sandbox','read-only','-c','approval_policy="never"'])];
  return ['exec',...managedCodexAgentArgs,...policy,'--skip-git-repo-check',...(model?['--model',model]:[]),'-c',mcpConfig??'mcp_servers={}','-C',workingDirectory,'--json','--output-last-message',output,'-'];
};
export {codexExecutionEnvelope} from './context-delivery';

export class CodexExecutor implements Executor {
  id='codex';name='Codex local';
  actions=[
    {id:'analyze',name:'Analisar',permissions:['filesystem.read','process.execute']},
    {id:'implement-feature',name:'Implementar tarefa',permissions:['filesystem.read','filesystem.write','process.execute']},
    {id:'review-code',name:'Revisar',permissions:['filesystem.read','process.execute']},
  ];
  constructor(private available:()=>boolean=()=>true,private readonly processObserver?:ProviderProcessObserver){}
  async execute(input:ExecutionInput){
    if(input.contextBridge&&(!input.contextBridge.codexMcp||currentIsolatedExecution()))throw new Error('Context Bridge Codex não homologado para este checkout.');
    const lease=currentWorkspaceWriteLease();
    if(!lease)throw new Error('Execução mutável sem proteção compartilhada do workspace.');
    await lease.assertActive();
    await assertIsolatedExecutionRoot(input.projectRoot);
    await assertIsolatedExecutionDirectory(input.workingDirectory);
    await assertWorkspaceWriteCoverage(input.workingDirectory);
    if(!this.available())throw new Error("O plugin de IA está desativado.");
    const budget=input.usageBudget?validateTokenBudget(input.usageBudget):null;
    const directory=await mkdtemp(join(tmpdir(),'orbit-run-')),output=join(directory,'result.txt');
    let mcp:Awaited<ReturnType<typeof prepareCodexContextBridge>>|undefined;
    const usage=new TokenBudgetTracker(budget);
    let processCompletion=Promise.resolve();
    try{
      const env:NodeJS.ProcessEnv={};
      for(const key of ['PATH','HOME','CODEX_HOME','TMPDIR','LANG','LC_ALL'])if(process.env[key])env[key]=process.env[key];
      env.CODEX_HOME=await prepareOrbitCodexHome();
      const childEnvironment=currentIsolatedExecution()?isolatedProcessEnvironment(env.CODEX_HOME):env;
      const envelope=codexExecutionEnvelope(input.action,input.permissions,input.prompt);
      if(budget&&Buffer.byteLength(envelope,'utf8')>budget.inputEstimate)throw new Error('Envelope excede a estimativa autorizada pelo orçamento.');
      if(input.contextDelivery){const receipt=prepareContextDelivery(input.prompt,envelope,input.contextDelivery);await input.contextDelivery.onDelivery?.(receipt);}
      if(input.contextBridge)mcp=await prepareCodexContextBridge(input.contextBridge,input.contextDelivery,input.signal,()=>input.onProgress?.('Context Bridge: catálogo MCP autorizado e consultado.'));
      let stdout='',assistantDelta='',progressFailure:unknown,progressTail=Promise.resolve();
      const report=(message:string)=>{const safe=redact(message.trim()).slice(0,1200);if(safe)progressTail=progressTail.then(()=>input.onProgress?.(safe)).then(()=>undefined).catch(error=>{progressFailure=error})};
      const consumeLine=(line:string)=>{
        try{
          const event=JSON.parse(line) as {type?:string;delta?:string;item?:{type?:string;server?:string;tool?:string;command?:string;status?:string;exit_code?:number;text?:string;changes?:Array<{path?:string;kind?:string}>}};
          usage.consume(event);
          const item=event.item;
          if(event.type==='thread.started')report('Sessão Codex iniciada no Forge.');
          else if(event.type==='turn.started')report('Codex começou a processar a demanda.');
          else if((event.type==='item/agent_message/delta'||event.type==='item/agentMessage/delta'||event.type==='message.delta')&&typeof(event.delta)==='string'){
            assistantDelta+=event.delta;
            if(assistantDelta.length>=500||assistantDelta.includes('\n')){report(`Codex: ${assistantDelta.slice(0,1000)}`);assistantDelta='';}
          }else if(item?.type==='command_execution'&&(event.type==='item.started'||event.type==='item/started'))report(`Comando iniciado: ${(item.command||'comando').slice(0,500)}`);
          else if(item?.type==='command_execution'&&(event.type==='item.completed'||event.type==='item/completed'))report(`Comando ${item.status==='failed'?'falhou':'concluído'}${typeof item.exit_code==='number'?` (código ${item.exit_code})`:''}: ${(item.command||'comando').slice(0,500)}`);
          else if(item?.type==='file_change'&&Array.isArray(item.changes))for(const change of item.changes){if(typeof change.path==='string'&&['add','delete','update'].includes(change.kind||''))report(`Arquivo ${change.kind==='add'?'criado':change.kind==='delete'?'removido':'alterado'}: ${basename(change.path).slice(0,180)}`)}
          else if(item?.type==='mcp_tool_call'&&item.server==='orbit_context_bridge'&&typeof item.tool==='string'&&/^[a-z_]{1,80}$/.test(item.tool))report(`Context Bridge: ${item.tool} ${event.type==='item.completed'?'concluída':'iniciada'}.`);
          else if(item?.type==='agent_message'&&typeof item.text==='string'&&(event.type==='item.completed'||event.type==='item/completed'))report(`Codex: ${item.text.slice(0,1000)}`);
          else if(event.type==='turn.completed')report('Codex concluiu a geração da resposta.');
          else if(event.type==='error')report('Codex reportou uma falha durante a execução.');
        }catch{/* Ignora linhas parciais ou diagnósticos que não sejam eventos Codex. */}
      };
      await new Promise<void>((resolve,reject)=>{
        const measured=spawnProviderProcess(process.env.CODEX_BIN||'codex',codexExecutionArgs(!!currentIsolatedExecution(),input.action==='implement-feature'&&input.permissions.includes('filesystem.write'),input.workingDirectory,output,input.model,mcp?.config),{env:childEnvironment,stdio:['pipe','pipe','pipe'],detached:process.platform!=='win32'},{source:'technical',runId:input.runId,cardId:input.cardId,projectId:input.projectId,actorId:input.userId,model:input.model,...input.providerProcessContext},this.processObserver);
        const {child}=measured;processCompletion=measured.completion;
        let reason:string|undefined,stderr='',bridgeFailure=false,finished=false;const mcpDiagnostics=mcp?new CodexMcpDiagnostics():undefined;let hardStop:ReturnType<typeof setTimeout>|undefined;
        const stop=()=>{if(reason||finished)return;reason=usage.receipt().budgetStatus==='exceeded'?'Orçamento de IA excedido; intervenção necessária.':bridgeFailure?'Canal MCP não foi autenticado.':input.signal.aborted?'Execução cancelada.':'Tempo limite excedido.';try{process.kill(-child.pid!,'SIGTERM')}catch{child.kill('SIGTERM')}hardStop=setTimeout(()=>{try{process.kill(-child.pid!,'SIGKILL')}catch{child.kill('SIGKILL')}},2000);hardStop.unref()};
        input.signal.addEventListener('abort',stop,{once:true});
        const timer=setTimeout(stop,Math.min(Number(process.env.ORBIT_EXECUTION_TIMEOUT_MS)||300000,900000));
        const onBridgeRevoked=()=>{bridgeFailure=true;stop()};
        if(mcp){mcp.signal.addEventListener('abort',onBridgeRevoked,{once:true});void mcp.authorize(child.pid).catch(onBridgeRevoked);if(mcp.signal.aborted)onBridgeRevoked();}
        child.stderr?.on('data',(chunk:Buffer)=>{const text=chunk.toString();stderr=(stderr+text).slice(-2000);mcpDiagnostics?.add(text)});
        child.stdout?.on('data',(chunk:Buffer)=>{stdout+=chunk.toString();const lines=stdout.split(/\r?\n/);stdout=lines.pop()||'';for(const line of lines)consumeLine(line);if(usage.receipt().budgetStatus==='exceeded')stop()});
        child.stdin?.on('error',()=>{});
        child.stdin?.end(envelope);
        const cleanup=()=>{finished=true;clearTimeout(timer);if(hardStop)clearTimeout(hardStop);input.signal.removeEventListener('abort',stop);mcp?.signal.removeEventListener('abort',onBridgeRevoked)};
        child.on('error',error=>{cleanup();reject(new Error((error as NodeJS.ErrnoException).code==='ENOENT'?'Codex não encontrado no servidor.':'Não foi possível iniciar o executor.'))});
        child.on('close',code=>{cleanup();if(stdout.trim())consumeLine(stdout);if(assistantDelta.trim())report(`Codex: ${assistantDelta.slice(0,1000)}`);for(const diagnostic of mcpDiagnostics?.finish()||[])report(`Diagnóstico MCP: ${diagnostic}`);void progressTail.then(()=>{if(reason)reject(new Error(reason));else if(progressFailure)reject(new Error('Não foi possível registrar o progresso real da execução no Workspace.'));else if(code!==0)reject(new Error(`Codex terminou com código ${code}: ${redact(stderr)}`));else resolve()})});
        if(input.signal.aborted)stop();
      });
      const receipt=usage.receipt();
      if(receipt.budgetStatus==='exceeded'||receipt.budgetStatus==='unverified')throw new Error('Orçamento de IA requer intervenção: '+receipt.budgetStatus);
      await mcp?.assertDiscovered();
      const text=redact((await readFile(output,'utf8')).trim());
      if(!text)throw new Error('O executor não retornou resultado.');
      return {summary:text.slice(0,1000),outputs:[{type:'text',label:'Resposta',value:text}],aiUsage:receipt};
    }finally{await processCompletion;input.onUsage?.(usage.receipt());try{await mcp?.close()}finally{await rm(directory,{recursive:true,force:true})}}
  }
}
