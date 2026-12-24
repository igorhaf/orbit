# P14 — Verificar Rumo e OLX

Estado parcial. Modelo GPT-6 Luna (`gpt-6-luna`), High, Standard, confirmado pelo despacho e retomada. Baseline branch `main`, commit `78554d0e`, árvore limpa antes da execução.

## Verificação

A consulta autenticada read-only OAM de 24 h respondeu para a fonte nativa do Rumo em 107 ms. A coleta retornou zero eventos e zero observações de componente. Assim, a fonte está disponível, mas a consulta não encontrou evidência atual para determinar validade da sessão OLX, expiração, latência de checagem ou falhas. `preflight --runtime rumo --state --live-health` retornou BLOCK e `runtimeHealth=divergent`; o próprio preflight declara que saúde de provedor externo não foi verificada.

A evidência histórica `GOAL_001_OLX_SESSION_OBSERVATIONS_EVIDENCE.json` registrava zero sessões configuradas, mas é anterior. Os hashes atuais de `browser-session.ts` e `browser-resource-observation.ts` coincidem com o recibo histórico. Os hashes de `browser-session.spec.ts`, do coletor compartilhado e de fontes adjacentes mudaram; por isso, a prova de fixture foi executada novamente contra os arquivos atuais.

O comando focal aprovado foi `cd products/rumo/app && TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import tsx --test --test-concurrency=1 apps/api/src/plugins/rumo-olx/browser-session.spec.ts apps/api/src/rumo-marketplace-observability.spec.ts`. Resultado: 5 aprovados, 0 falhas e 1 skip. As fixtures usam respostas e cookies sintéticos. Cobrem classificação explícita de expiração, estado desconhecido em falha/ambiguidade, aviso de expiração, privacidade de observação e filtro OAM. Nenhuma chamada OLX ou sessão real ocorreu.

## Conclusão e retomada

R20 permanece parcial. A fixture demonstra regras locais, não saúde atual da conta. A sessão e o aviso não podem ser correlacionados com estado operacional pois o OAM atual não contém evento OLX e a consulta disponível não expõe sessão do ator. Para completar a verificação operacional, uma leitura autorizada do estado de sessão em Rumo ou evento atual de `olx_session_check` precisa estar disponível. Se exigir autenticação humana OLX, o ponto de retomada é o operador concluir o acesso manualmente no fluxo normal e autorizar a consulta read-only de estado. Não usar publicação, mensagens ou automação de CAPTCHA/2FA.

Não houve alteração de produto, código, contratos ou versão compartilhada. Relatórios e checkpoint registram apenas o resultado read-only e as fixtures. Arquivos P14 estão em `Data Doc/GOAL_003_MODULAR_V4/`; mudanças anteriores preservadas. Referência Git de entrada `78554d0e`.
