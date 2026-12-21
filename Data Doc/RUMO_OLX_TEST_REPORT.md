# Testes — incremento parcial

- Forge: `spider.spec.ts`, `operations-route.spec.ts` e `web-workflow.spec.ts`: 12/12 aprovados, sem rede ou navegador.
- Rumo: `rumo-olx.spec.ts`: 3/3 aprovados com doubles, sem banco real.
- Registro: instanciação do registry verificou pai, filho, habilitação e correspondência de rota.
- ESLint focal da interface: passou.
- TypeScript API Rumo: falhou em três referências preexistentes a métodos ausentes de Vault em testes. TypeScript web: agente reportou falhas preexistentes de rotas geradas collections e tipos Trello.
- Interface visual, banco, migração, integração com OLX e regressão integral não foram verificados. Primeira tentativa ESLint na pasta errada falhou por não localizar configuração; repetida na pasta web passou.

Continuação: testes de `rumo-olx.spec.ts` e `ai-assistance.spec.ts` passaram 7/7; cobrem validação e acesso isolado com doubles, sem banco/IA real. ESLint web passou. TypeScript API permaneceu com três erros Vault preexistentes. Migrações e interface visual não foram executadas.

Cliente OLX experimental: três cenários simulados passaram; total dos três arquivos de teste Rumo nesta execução: 10/10. Não houve requisição externa.

## Sessão interativa e notificações

- Teste focal do Rumo (sessão, subplugin e notificações): 16/16, com doubles, sem navegador ou banco reais.
- Notificações: agente reportou 9/9 por runtime e 2/2 no contrato Core.
- ESLint focal do painel e do serviço/controller passou. TypeScript da API continua com três erros preexistentes em testes Vault.
- A migração 249 não foi aplicada e a autenticação real/2FA não foi executada. O verificador identifica apenas 401 e redirecionamento conhecido de login; respostas bem-sucedidas não demonstram sessão ativa e ficam como `unknown`.
- `shared check` reporta divergências anteriores. Os locks não foram atualizados porque a integridade cobre o pacote inteiro e outras projeções não correspondem à fonte Core. As cinco cópias do contrato de notificações foram alinhadas fisicamente.

Continuação: suíte focada do subplugin, sugestões, sessão, chat e cliente simulado passou 13/13; ESLint focal da interface passou. Não há teste com PostgreSQL, navegador, conta OLX ou envio/recepção de mensagem.


## Retomada 2026-12-15 — sem testes executados

Alterações ainda não verificadas: classificador de sessão positiva por conta.olx.com.br/anuncios; redirect /acesso como expiração; checagem imediata após captura; bloqueio do worker para qualquer estado diferente de valid; contadores do overview; validação de prontidão; categoria e IDs de imagens no editor. Nenhum lint, compilação, teste unitário, PostgreSQL, browser ou chamada OLX foi executado nesta retomada. Resultados anteriores registrados acima não validam estas edições.



## Incremento 3 — estado não verificado

Adicionados browser-adapter.ts, worker/adapter wiring no main, POST de operação, retry e reconciliação manual; a UI oferece Publicar na OLX e ações por estado. Mudanças incluem bloqueio de edição local sob operação ativa, registro de publication readiness e notificações de publicação/intervenção. Não foram executados lint, TS, testes unitários/integração, browser nem OLX. Os resultados anteriores listados neste arquivo antecedem estes arquivos e não são evidência da alteração presente.



## Validações estáticas posteriores

- ESLint focal do API Rumo (adapter, sessão, controller, service, worker, ledger, main): passou sem avisos.
- ESLint focal da tela OlxPage: passou sem avisos.
- TypeScript API: nenhum erro novo nos arquivos OLX após corrigir os tipos do adapter; persistem três erros Vault preexistentes (métodos createVaultCategory, copyVaultToCard e vaultCategories ausentes nos testes).
- TypeScript Web: permanece reprovado por arquivos de tipos gerados de rotas removidas collections e por tipos Trello/ListIntegration ausentes em outros componentes; OlxPage não aparece entre os erros.
- Não rodei testes unitários, funcionais, navegador, banco, migrações ou chamadas à OLX. O adapter e os seletores reais seguem sem validação.



Editor exibe resumo determinístico do overview e restringe seleção visual a seis imagens. Serviço/adapter também bloqueiam arquivo selecionado acima de 5 MiB e total acima de 30 MiB, conforme orientação OLX consultada; mudanças de UI/backend ainda precisam de novo lint/TS depois deste ajuste, sem teste funcional.



Após as validações estáticas registradas acima, foram adicionados migration 252, campo CEP, limite de 6 fotos/5 MiB e indicador de overview; não houve lint/TS/testes após essas últimas alterações ainda.



## Validações estáticas finais desta retomada

- ESLint focal API e OlxPage: passou após adicionar CEP, limites de imagens e overview.
- TypeScript API: sem erros no código OLX; apenas 3 falhas Vault em suites existentes.
- TypeScript Web: sem erros em OlxPage; falha em tipos gerados de Collections removidas e contratos Trello/ListIntegration em outros componentes existentes.
- Nenhum teste automatizado, browser, banco/migration ou integração OLX foi executado. A implementação externa ainda não está validada.

## Validação estática do incremento 4 — 2026-12-15

- ESLint focal da API em `main.ts`, AccessGuard, Codex provider e plugin `rumo-olx`: passou sem warnings.
- ESLint focal da tela `OlxPage.tsx`: passou sem warnings após correção de regra React hooks.
- TypeScript API: não acusa arquivos novos do OLX; projeto não compila globalmente devido a três erros preexistentes de Vault (`createVaultCategory`, `copyVaultToCard`, `vaultCategories`).
- TypeScript web: continua bloqueado por tipos gerados de rotas Collections inexistentes e contratos Trello/ListIntegration em componentes de quadro; nenhuma ocorrência em `OlxPage.tsx`.
- `git diff --check` passou para arquivos rastreados no momento da verificação.
- Não foram rodados testes unitários, integração, browser, build, migrations ou chamadas externas. Não foram iniciados serviços nem Chromium.

A validação funcional de login 2FA, CAPTCHA, publicação, edição, webhook, chat, aplicação das migrations e sync deve ser feita em ambiente operacional autorizado pelo usuário.



## Revisão estática — incremento 5 (2026-12-15)

- ESLint focal da API Rumo/OLX e da página `OlxPage.tsx`: passou antes dos últimos ajustes para corrigir 3 erros novos de TypeScript.
- `tsc --noEmit -p apps/api/tsconfig.json`: primeira execução apontou 3 erros novos nas rotas/validação das observações de preço, além dos 3 erros já conhecidos nos testes Vault. Os 3 erros OLX foram corrigidos, mas ainda falta repetir TSC após correção.
- `git diff --check`: passou; árvore `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`, 368 entradas no status durante a revisão (alterações preexistentes e desta tarefa misturadas; sem stage ou commit).
- Nenhum teste foi executado. Sem build, browser, servidor, DB, migration, conta OLX ou chamada externa.
- Pendências manuais: migrations 246–256, OAuth/2FA/CAPTCHA, seletores e categoria real, webhook/chat e inspeção de sync. Ver `RUMO_OLX_PENDING_ITEMS.md`.


### Fechamento da revisão estática deste incremento

- ESLint API focal — incluindo `main.ts`, Access, todo `rumo-olx` e `external-project-spider/secure-web-request.ts`: passou sem saída/avisos.
- ESLint `OlxPage.tsx`: passou sem saída/avisos.
- TypeScript API: nenhum erro nos módulos Spider/OLX; permanecem três erros em testes Vault existentes (`createVaultCategory`, `copyVaultToCard`, `vaultCategories`).
- TypeScript web: falha em tipos Next gerados de rotas Collections ausentes e tipos Trello/ListIntegration ausentes em componentes de integração de quadros; nenhum erro aponta para `OlxPage.tsx`.
- `git diff --check` passou; branch e HEAD mantidos. O status atual tem 368 caminhos; alterações de trabalho compartilhado anteriores coexistem e não foram staged/commitadas.

Essas verificações não substituem unit, integração ou operação. A tarefa não executou testes por browser/DB/OLX nem qualquer efeito externo.


Foi incluído endpoint de link de anúncio existente e reconciliação após sync; ESLint e TSC focal finais devem cobrir estes arquivos, sem execução de cenários funcionais ou DB.


## Status consolidado dos critérios de aceite — 2026-12-15

| # | Critério | Situação atual |
|---:|---|---|
| 1 | Interface de produtos/anúncios | Implementada em código; UI não exercitada em runtime |
| 2 | Integração específica OLX | Adaptadores browser/API e subplugin presentes; sessão/categoria reais pendentes |
| 3 | Publicar/atualizar com confirmação | Implementado com evidência de resultado e estado inconclusivo; não validado na conta |
| 4 | Sync/reconciliação | Link de URL, sync manual/periódico e snapshot implementados; sem descoberta automática e sem sobrescrita local |
| 5 | Chat | OAuth, webhook, deduplicação, sugestão, envio explícito e reconciliação implementados; operação real pendente |
| 6 | IA existente | Sugestão estruturada para título/descrição, imagens, resposta e diagnóstico; sem chamada real nesta tarefa |
| 7 | Evidência/preço | Comparáveis manuais com mediana determinística por região/condição e janela; não são preços vendidos nem coleta automática |
| 8 | Determinismo/economia de tokens | Sync, validações, comparações, agenda e mediana são determinísticos; IA só sob ação explícita |
| 9 | Erros/diagnóstico/notificações | Códigos e notificações presentes; diagnóstico IA acionado pela UI, não chamado automaticamente para todo erro |
| 10 | Rastreabilidade | Ledger/eventos/lease e histórico de operações no modelo; DB não aplicado/verificado |
| 11 | Isolamento | Escopo por proprietário e sessão cifrada implementados no código; DB/runtime pendentes |
| 12 | Componentes compartilhados | Spider HTTPS sincronizado entre Forge/Rumo; leitura pública Rumo usa DNS pinado; regressão Forge não executada |
| 13 | Regressões | Não executadas nesta retomada, conforme combinado para validação posterior |
| 14 | Testes aplicáveis | Lint e análise estática executados; suítes e cenários funcionais não executados |
| 15 | Documentação | Relatórios complementares atualizados sob `Data Doc/` |
| 16 | Operação externa | Pendente de migrations, conta/2FA, seletores/categoria, OAuth/webhook e validação autorizada |

A implementação está pronta para validação no ambiente do usuário, mas não deve ser descrita como integração operacionalmente validada. O vínculo de anúncio é explícito e não importa/mescla conteúdo por suposição; sync guarda snapshot separado.


## Validação final pós-vínculo — 2026-12-15

Depois dos endpoints de vínculo, fluxo de preço, leitura Spider e alinhamento das cópias, ESLint API Rumo (incluindo controller/service/ledger/worker/Spider) e ESLint `OlxPage.tsx` passaram. ESLint da cópia canônica Forge Spider também passou. TSC API aponta apenas três erros preexistentes nos specs de Vault. TSC Web tem erros de páginas Collections removidas/tipos gerados e contratos Trello/ListIntegration em componentes de quadro; não aponta `OlxPage.tsx`. `git diff --check` passou. Nenhuma suíte foi executada nesta tarefa.


### 2026-12-20 — Validação de recursos locais do navegador

Core 1.19.265 e Observability 1.0.61 instrumentam o navegador Chromium dedicado a publicações/edições Rumo OLX através de agregados de requisições e amostras de processos. O medidor limita concorrência e volume de leituras, não aguarda a coleta para concluir a operação e não captura URLs, cabeçalhos, corpos, credenciais ou identificadores de processo. Os campos aditivos federados preservam os contadores de resultado legados. A migração 338 foi aplicada pelo mecanismo versionado aos quatro bancos identificados, sem exclusão de dados de negócio. O coletor reaproveita a fila, deduplicação e retenção de 30 dias existentes.

A prova real local com Chromium, servidor HTTP descartável e PostgreSQL 18.7 observou 3 requisições, 2 conclusões, 1 falha controlada e 2 tamanhos conhecidos: 12 bytes enviados e 47 recebidos nos corpos medidos. Duas amostras CDP resultaram em 400.000 µs de CPU observada e 346.932 KiB de maior RSS agregado amostrado. Valores são observações do processo local, com CPU como limite inferior e RSS incluindo páginas compartilhadas. A migração preservou um recibo legado desconhecido, rejeitou duas alterações incoerentes e a projeção federada preservou o formato anterior dos quatro contadores de resultado. Nenhuma conexão OLX ou publicação real foi feita e nenhum evento sintético foi inserido nas bases operacionais. Login manual e checagem de sessão continuam fora dessa instrumentação.

Evidências `GOAL_001_BROWSER_RESOURCE_OBSERVATIONS_EVIDENCE.json` e `GOAL_001_BROWSER_RESOURCE_OBSERVATIONS_ACTIVATION.json`.


O gate Core aprovou sete comandos, 604 testes e quatro ignorados. A suíte direcionada da API aprovou 23 testes e ignorou 15 dependentes de banco; a prova descartável executou de fato SQL, Chromium e validação de contrato. Dez testes de métricas Web e typecheck Rumo aprovados. DSR V62 sem discrepâncias, quatro fontes OAM disponíveis, 46 revisões de propriedade vigentes, 25 fluxos projetados e catálogo funcional sem regras desatualizadas. O OAM real não apresentou operação OLX na janela. Foram conciliados 15 registros técnicos e quatro funcionais (29 vigentes, zero desatualizados). Recibo `GOAL_001_BROWSER_RESOURCE_OBSERVATIONS_KR_RECEIPT.json`. A cobertura global continua 60/67 (89,6%).


### 2026-12-20 — Validação da telemetria de sessão

Core 1.19.266 e Observability 1.0.62 registram separadamente a janela manual de autenticação OLX e o probe periódico de validade. O estado `captured` representa persistência cifrada, `closed` encerramento sem captura e `failed` tentativa de abertura malsucedida. O probe registra `valid`, `expired` ou `unknown`, com duração e classe HTTP. O observador do navegador dedicado coleta contagem de requisições, CPU local e RSS amostrado a cada cinco segundos; desabilita a leitura dos tamanhos dos corpos durante autenticação. O probe também mantém volumes desconhecidos e não registra URL, cabeçalhos, cookies, credenciais ou proprietário. Encerramento do navegador libera imediatamente a conexão ativa, permitindo reconectar, com proteção contra fechamento de outra sessão. A migração 339 estende os componentes e restrições sem reescrever recibos anteriores.

A prova local real em Chromium e PostgreSQL 18.7 observou duas requisições iniciadas e concluídas, nenhum tamanho medido, três amostras de CPU (240.000 µs observados) e três de RSS (356.832 KiB de maior valor agregado amostrado). Duas requisições HTTP locais produziram estados expired e unknown, sem volume de autenticação. O PostgreSQL rejeitou três mutações incompatíveis e preservou o recibo antigo. Os testes do serviço exercitaram captura cifrada sintética, status válido, expiração, notificação única, estado desconhecido e encerramento do navegador, sem conexão OLX. A validade da sessão continua independente do resultado de captura. O banco Rumo não continha sessão cadastrada no momento da leitura operacional. Nenhuma autenticação real foi requisitada e nenhum recibo sintético foi inserido no ambiente de negócio.

Evidências `GOAL_001_OLX_SESSION_OBSERVATIONS_EVIDENCE.json` e `GOAL_001_OLX_SESSION_OBSERVATIONS_ACTIVATION.json`.


Gate Core aprovado: sete comandos, 604 testes e quatro ignorados. Suítes direcionadas: Rumo 14 aprovados, Forge 25 aprovados e 15 dependentes de banco ignorados, Web 10 aprovados; typecheck Rumo aprovado. A migração 339 foi aplicada e suas três restrições verificadas nos quatro bancos. DSR V63 zero discrepâncias, quatro fontes OAM disponíveis, 46 revisões de propriedade vigentes, 25 fluxos projetados. Treze registros técnicos e quatro catálogos funcionais conciliados (29 vigentes, nenhum desatualizado). Recibo `GOAL_001_OLX_SESSION_OBSERVATIONS_KR_RECEIPT.json`. A cobertura global permanece 60/67 (89,6%).
