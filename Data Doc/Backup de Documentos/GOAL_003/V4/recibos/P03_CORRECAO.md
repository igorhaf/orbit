# P03 — Corrigir o prazo da busca assistida e limitar o consumo

Complemento aprovado de R05 incorporado à retomada oficial de P03 em GPT-6.2 Sol Medium Standard. Execução serial. O manifesto e o critério de aceite do V4 regem esta retomada.

## Diagnóstico local

1. Ler P03_RETRY_EVIDENCE.json. No run 59da2a60-6078-489b-a42f-79513a48223c a busca terminou por expiração após 2.001 ms. O manifesto concedeu 2.000 ms. Usar somente hashes e tempos.
2. Reproduzir a consulta curta com corpus de teste autorizado. Medir em série autorização, preparação do catálogo, recuperação, revalidação de fontes e emissão em knowledge-bridge.ts. Registrar o tamanho e a origem do corpus. Verificar a versão carregada nos dois hosts.
3. Corrigir a etapa lenta comprovada ou dimensionar o prazo por medição isolada com ORBIT_CONTEXT_BRIDGE_REQUEST_TIMEOUT_MS, dentro dos limites do host. Preservar as revalidações de ACL, identidade, conteúdo, política e revogação. Testar busca válida, revogação durante a consulta e supressão da resposta tardia. Aplicar o fluxo oficial de pacotes se houver mudança compartilhada.

## Condições para repetir a prova

Conferir no catálogo autorizado que token_budget possui limite finito aplicável a review-code e que a execução respeita o limite de tentativas. Se o plano for unlimited, interromper antes do POST. Exigir revisão compatível, somente leitura, chave nova e autorização específica. Observar a pressão local e limitar concorrência a um.

## Aceite

O recibo da nova revisão vincula agente, modelo, orçamento, uso, escopo e OAM ao mesmo run. Cada ferramenta apresenta evento de autorização (fase authorized) seguido de response_emitted com hash na mesma solicitação. Registrar entrega e consumo conforme a telemetria real. Conservar ambos os recibos anteriores. Executar a checagem de P03_COMO_TESTAR.md com o identificador novo e retomar o checkpoint pelo controlador.

## P03 — Ajuste local de orçamento e prazo de busca

Aplicado teto de 220.000 tokens por execução de review-code no projeto Orbita. A consulta local levou 1.807 ms para 12 fontes. Com atraso simulado de 40 ms por autorização, expirou aos 2 s e terminou em 2.965 ms com prazo de 5 s. Os dois hosts ainda usam o prazo configurado de 2.000 ms. O recibo de 59da2a60 continua sem resposta da busca. A fixture com 5.000 ms passou. Evidência em Data Doc/GOAL_003_MODULAR_V4/P03_CORRECAO_EVIDENCE.json. R05 parcial.

## Verificar antes do envio

Executar na raiz com os builds locais do Workspace e do Forge. O diagnóstico usa o catálogo do projeto e um ator de teste local. A sequência lê arquivos autorizados e imprime apenas tempos e contagens.

```sh
ORBIT_CONTEXT_COMPILER_ENABLED=1 ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED=1 ORBIT_CONTEXT_BRIDGE_ENABLED=1 ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED=1 ORBIT_CONTEXT_BRIDGE_REQUEST_TIMEOUT_MS=5000 nice -n 15 timeout 35s node --max-old-space-size=320 tools/orbit/p03-knowledge-probe.mjs
ORBIT_CONTEXT_COMPILER_ENABLED=1 ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED=1 ORBIT_CONTEXT_BRIDGE_ENABLED=1 ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED=1 ORBIT_CONTEXT_BRIDGE_REQUEST_TIMEOUT_MS=5000 nice -n 15 timeout 35s node --max-old-space-size=320 tools/orbit/p03-knowledge-probe.mjs --check-hosts
```

O segundo comando retorna código 2 quando os arquivos de ambiente divergem do prazo solicitado. A verificação considera a configuração persistida. O novo manifesto deve confirmar o valor efetivo. Uma mudança de prazo exige reconciliação dos vínculos ativos. Usar a janela operacional autorizada dos dois serviços e restaurar o valor anterior caso as verificações falhem.

O teto vale para todas as revisões review-code deste projeto. O plano usa entrada e reserva de saída para recusar estimativas acima do teto. A contabilização pelo provedor pode detectar excesso depois de um turno. Para R05, usar uma única solicitação com chave persistida e consultar o mesmo recibo se a conexão cair. Proibir reenvio em caso de estado incerto. O número máximo de tentativas no projeto é independente do limite desta prova.
