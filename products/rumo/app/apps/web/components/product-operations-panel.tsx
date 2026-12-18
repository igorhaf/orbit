'use client';

export type ProductMonitoringSummary = {
  window: string;
  aiEnabled?: boolean;
  queues: { status: string; byKindAndStatus: { kind: string; status: string; count: number; deterministic?: number; assisted?: number; unknown?: number }[] };
  backups: { status: string; byKindAndStatus: { kind: string; status: string; count: number }[] };
  rag: { domainAssistant: { status: string; lexical_searches: number; vector_searches: number }; dynamicSearch: { status: string; searches: number; failures: number } };
  aiActivity?: { status: string; operations: number|null; failures: number|null; measured: number|null; inputTokens: number|null; outputTokens: number|null };
  agentOperations?: { status: string; runs: number|null; failures: number|null };
};

export function summarizeProductOperations(monitoring:ProductMonitoringSummary){
  const queues=monitoring.queues.status==='available'?monitoring.queues.byKindAndStatus:null;
  const backups=monitoring.backups.status==='available'?monitoring.backups.byKindAndStatus:null;
  const modes=queues?.every(({deterministic,assisted,unknown,count})=>
    [deterministic,assisted,unknown].every(value=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0)&&
    Number(deterministic)+Number(assisted)+Number(unknown)===count)
    ?queues.reduce((total,row)=>({deterministic:total.deterministic+Number(row.deterministic),assisted:total.assisted+Number(row.assisted),unknown:total.unknown+Number(row.unknown)}),{deterministic:0,assisted:0,unknown:0}):null;
  return {queued:queues?.reduce((total,row)=>total+row.count,0)??null,queueFailures:queues?.filter(row=>['error','failed'].includes(row.status)).reduce((total,row)=>total+row.count,0)??null,backupCopies:backups?.reduce((total,row)=>total+row.count,0)??null,modes};
}

function Counter({ label, value, detail }: { label: string; value: number | string | null | undefined; detail: string }) {
  return <div className="rounded-lg border border-[#dfe1e6] bg-[#f7f8fa] p-3"><h3 className="text-xs font-semibold text-[#626f86]">{label}</h3><p className="mt-1 text-xl font-bold text-[#172b4d]">{value??'Indisponível'}</p><p className="mt-1 text-xs text-[#626f86]">{detail}</p></div>;
}

export function ProductOperationsPanel({ monitoring }: { monitoring: ProductMonitoringSummary }) {
  const aiEnabled=monitoring.aiEnabled===true;
  const {queued,queueFailures,backupCopies,modes}=summarizeProductOperations(monitoring);
  const activity=monitoring.aiActivity?.status==='available'?monitoring.aiActivity:null;
  const agents=monitoring.agentOperations?.status==='available'?monitoring.agentOperations:null;
  return <section aria-label="Resumo de operações do produto" className="rounded-xl border border-[#dfe1e6] bg-white p-4 sm:p-5">
    <h2 className="text-lg font-bold">Operações do produto</h2>
    <p className="mt-1 text-sm text-[#626f86]">Contagens do próprio ambiente na janela de {monitoring.window}.</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Counter label="Execuções registradas" value={queued} detail="Filas de Cards, comentários, prompts e entregas"/>
      <Counter label="Falhas nas filas" value={queueFailures} detail="Execuções com erro registrado"/>
      <Counter label="Cópias de backup" value={backupCopies} detail="Operações registradas na janela"/>
      {aiEnabled&&<Counter label="Busca lexical do assistente" value={monitoring.rag.domainAssistant.status==='available'?monitoring.rag.domainAssistant.lexical_searches:null} detail="Recuperação determinística registrada"/>}
    </div>
    {aiEnabled&&<div className="mt-5 border-t border-[#dfe1e6] pt-4">
      <h3 className="text-sm font-bold">Tráfego de IA e agentes operacionais</h3>
      <p className="mt-1 text-xs text-[#626f86]">Registros retidos no diário de atividade do ambiente durante a janela. Tokens somente de operações com entrada e saída medidas.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Counter label="Execuções determinísticas" value={modes?.deterministic} detail="Rota local de leitura com decisão registrada"/>
        <Counter label="Execuções assistidas" value={modes?.assisted} detail="Rota Codex ou prompt com modelo associado"/>
        <Counter label="Modo desconhecido" value={modes?.unknown} detail="Execuções sem classificação comprovada"/>
        <Counter label="Atividades de IA" value={activity?.operations} detail="Total registrado no diário"/>
        <Counter label="Falhas de IA" value={activity?.failures} detail="Atividades encerradas com erro"/>
        <Counter label="Tokens de entrada" value={activity?.inputTokens} detail={`${activity?.measured??'—'} atividades com medição`}/>
        <Counter label="Tokens de saída" value={activity?.outputTokens} detail="Uso efetivamente registrado"/>
        <Counter label="Execuções de agentes" value={agents?.runs} detail="Todas as execuções registradas na janela"/>
        <Counter label="Falhas de agentes" value={agents?.failures} detail="Execuções de agentes com erro"/>
        <Counter label="Buscas dinâmicas" value={monitoring.rag.dynamicSearch.status==='available'?monitoring.rag.dynamicSearch.searches:null} detail={monitoring.rag.dynamicSearch.status==='available'?`${monitoring.rag.dynamicSearch.failures} falhas registradas`:'Fonte de auditoria indisponível'}/>
      </div>
    </div>}
  </section>;
}
