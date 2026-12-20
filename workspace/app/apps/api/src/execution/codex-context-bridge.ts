import {stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import type {ContextBridgeLimits} from './context-bridge';
import type {ContextBridgeExecutorHandle} from './context-bridge';
import type {ContextDeliveryContract} from './context-delivery';
import {createContextBridgePeer,readContextBridgePeerIdentity} from './context-bridge-peer';
import {currentIsolatedExecution} from './isolated-execution-policy';
import {currentWorkspaceWriteLease} from './workspace-coordinator';
import {redact} from './security';

/** One supervised Codex invocation receives one bound MCP endpoint. Both Card
 * execution adapters share this bootstrap and the same discovery requirement. */
export async function prepareCodexContextBridge(bridge:ContextBridgeExecutorHandle,delivery:ContextDeliveryContract|undefined,signal?:AbortSignal,onDiscovery?:()=>Promise<void>|void){
  if(!bridge.codexMcp||currentIsolatedExecution())throw new Error('Context Bridge Codex não homologado para este checkout.');
  const lease=currentWorkspaceWriteLease();
  if(!lease)throw new Error('Context Bridge Codex exige proteção compartilhada do workspace.');
  await lease.assertActive();
  if(!delivery?.dynamicContextBudgetBytes)throw new Error('O MCP exige reserva de contexto compilada.');
  const limits=bridge.descriptor.limits as unknown as ContextBridgeLimits;
  if(!limits||limits.maxTotalBytes!==delivery.dynamicContextBudgetBytes)throw new Error('Orçamento MCP divergente do contrato de entrega.');
  const entry=resolve(__dirname,'context-bridge-mcp-entry.js');
  if(!(await stat(entry).catch(()=>null))?.isFile())throw new Error('Entrypoint MCP indisponível.');
  const argv=[process.execPath,entry];
  const authority=AbortSignal.any([bridge.signal,lease.signal,...(signal?[signal]:[])]);
  let discovered=false;
  const peer=await createContextBridgePeer({
    exchange:async request=>{
      const response=await bridge.exchange(request);
      if(!discovered&&request&&typeof request==='object'&&(request as {method?:string}).method==='capabilities/list'&&response&&typeof response==='object'&&'result' in response){
        await onDiscovery?.();
        discovered=true;
      }
      return response;
    },signal:authority,maxFrameBytes:limits.maxRequestBytes,maxResponseBytes:limits.maxResponseBytes+256,maxPendingRequests:limits.maxConcurrent,handshakeTimeoutMs:20000,
  });
  const bootstrap=JSON.stringify({endpointPath:peer.endpointPath,publicKey:peer.publicKey,limits,presentation:'structured'});
  const config=`mcp_servers={orbit_context_bridge={command=${JSON.stringify(argv[0])},args=[${JSON.stringify(argv[1])}],env={ORBIT_CONTEXT_BRIDGE_BOOTSTRAP=${JSON.stringify(bootstrap)}},startup_timeout_sec=20,tool_timeout_sec=30}}`;
  return {
    config,signal:authority,
    async authorize(pid:number|undefined){
      if(!pid)throw new Error('Executor MCP sem processo.');
      await peer.authorizeDescendant(await readContextBridgePeerIdentity(pid),argv);
      await peer.connected;
    },
    async assertDiscovered(){
      if(authority.aborted||!discovered)throw new Error('O cliente Codex não concluiu a descoberta autorizada do catálogo MCP.');
      await peer.connected;
    },
    close:()=>peer.close(),
  };
}

/** Keep only bounded, redacted MCP diagnostics. Provider stdout remains separate. */
export class CodexMcpDiagnostics {
  private tail='';
  private lines:string[]=[];

  add(text:string){
    if(this.lines.length>=6)return;
    const lines=(this.tail+text).split(/\r?\n/);
    this.tail=(lines.pop()||'').slice(-2000);
    for(const line of lines)this.collect(line);
  }

  private collect(line:string){
    if(this.lines.length<6&&/MCP server|MCP startup|MCP client|Orbita MCP|tools\/list|MCP error/i.test(line))this.lines.push(redact(line).slice(0,350));
  }

  finish(){
    this.collect(this.tail);
    this.tail='';
    return [...this.lines];
  }
}
