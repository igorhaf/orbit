# P03 — Corrigir o prazo da busca assistida e limitar o consumo

Proposta complementar para a retomada de R05. Referência Git 27b32c22. A integração ao despacho exige o contrato de execução do programa. Configuração proposta GPT-6.2 Sol Medium Standard. Execução serial.

## Diagnóstico local

1. Ler P03_RETRY_EVIDENCE.json. No run 59da2a60-6078-489b-a42f-79513a48223c a busca terminou por expiração após 2.001 ms. O manifesto concedeu 2.000 ms. Usar somente hashes e tempos.
2. Reproduzir a consulta curta com corpus de teste autorizado. Medir em série autorização, preparação do catálogo, recuperação, revalidação de fontes e emissão em knowledge-bridge.ts. Registrar o tamanho e a origem do corpus. Verificar a versão carregada nos dois hosts.
3. Corrigir a etapa lenta comprovada ou dimensionar o prazo por medição isolada com ORBIT_CONTEXT_BRIDGE_REQUEST_TIMEOUT_MS, dentro dos limites do host. Preservar as revalidações de ACL, identidade, conteúdo, política e revogação. Testar busca válida, revogação durante a consulta e supressão da resposta tardia. Aplicar o fluxo oficial de pacotes se houver mudança compartilhada.

## Condições para repetir a prova

Conferir no catálogo autorizado que token_budget possui limite finito aplicável a review-code e que a execução respeita o limite de tentativas. Se o plano for unlimited, interromper antes do POST. Exigir revisão compatível, somente leitura, chave nova e autorização específica. Observar a pressão local e limitar concorrência a um.

## Aceite

O recibo da nova revisão vincula agente, modelo, orçamento, uso, escopo e OAM ao mesmo run. Cada ferramenta apresenta evento de autorização (fase authorized) seguido de response_emitted com hash na mesma solicitação. Registrar entrega e consumo conforme a telemetria real. Conservar ambos os recibos anteriores. Executar a checagem de P03_COMO_TESTAR.md com o identificador novo e retomar o checkpoint pelo controlador.
