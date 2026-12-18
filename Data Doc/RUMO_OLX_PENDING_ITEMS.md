# Pendências

- Implementar conexão OLX real, credenciais e sessão por conta, publicação, confirmação e reconciliação, chat, imagens, fila, histórico, agendamento, notificações e IA assistiva.
- Validar suporte às categorias e habilitação da conta; executar integração somente com autorização e sem enviar mensagens ou publicar anúncios reais sem autorização específica.
- Implementar adaptador de navegador seguro se necessário; o executor genérico não oferece isolamento de rede por si.
- Aplicar migração apenas no contexto apropriado e validar banco e UI em ambiente autorizado. A migração atual não foi aplicada.
- Finalizar o restante dos critérios e documentação do Goal 003; esta entrega não resolve o Goal integralmente.

Continuação: persistência de imagens e sugestões textuais possuem código, mas aguardam aplicação de migrations e verificação real. Cliente/ledger experimentais precisam de revisão, testes e integração antes de poderem ser utilizados; não há worker nem conexão de conta.

Atualização de testes: o cliente OLX experimental passou em três testes com transporte simulado (submissão pendente, erro de rede inconclusivo e confirmação por status). Ele continua sem integração ao serviço, conta ou worker e não foi validado contra a OLX.

Sessão interativa: implementar e validar reconhecimento positivo de sessão autenticada em resposta OLX comprovada; a verificação atual só detecta evidências específicas de expiração e retorna desconhecido em demais casos. Validar 2FA e navegador visual em host acessível ao usuário; aplicar migração e iniciar versão atualizada somente em fluxo operacional autorizado. Conectar a sessão às operações de publicação/chat ainda não implementadas.

Continuação: o chat armazena somente conversas já registradas e rascunhos locais; faltam importação, envio externo e integração de IA para respostas. O ledger permite consulta/cancelamento, mas não há rota de criação conectada nem adaptador ativo; não é possível publicar pelo Rumo. Campos novos não cobrem todo o editor nem possuem teste de banco. Migrations ainda não aplicadas.


## Pendências verificadas em 2026-12-15

1. Bloqueio principal: registrar adaptador OLX e ligar RumoOlxWorker ao módulo; worker.ts não está nos providers de main.ts e não há token OLX_OPERATION_ADAPTER.
2. Criar endpoints autorizados de enqueue/reconciliação com confirmação explícita e chave idempotente; ledger.enqueue existe, mas controller/UI não o expõem.
3. Implementar publicação e atualização de produtos domésticos via browser autenticado, com confirmação externa e intervenção para captcha/campos não reconhecidos. Não existe hoje. A API oficial requer credenciais OAuth de integrador e sua documentação não comprova cobertura geral doméstica.
4. Implementar importação e sync bidirecional, política de autoridade por campo, conflitos e idempotência.
5. Implementar recebimento de chat por webhook e envio autorizado; hoje só existem leitura de linhas locais e rascunhos.
6. Completar editor com atributos dinâmicos da categoria, localização/CEP e perfil; seleção visual de imagens foi iniciada, mas sem catálogo de categorias.
7. Completar IA para imagens, dados estruturados, preços com referências rastreáveis, respostas e diagnóstico; manter revisão explícita.
8. Validar regressões Forge Spider/projeções, registry Forge, migrations em DB isolado, integrações e interface. Nenhum teste foi executado após as edições desta retomada.
9. Testar autenticação visual/2FA com a pessoa usuária; nunca registrar senha, cookie ou token. Sem conta validada, não declarar operação externa funcional.

A classificação positiva de sessão foi alterada nesta retomada: valid somente em HTTP 200 para /anuncios, expired em 401 ou redirect /acesso. Teste real ainda pendente.



## Atualização após o incremento 3

A publicação nova agora tem rota de enqueue, confirmação explícita, ledger/worker registrado, browser adapter Playwright visível, anexação de imagens, limite de domínio, prevenção de retry após submit, conciliação manual e notificações. Isso ainda é código sem teste. Ações externas reais não foram disparadas nesta edição.

Pendências atualizadas:
- Validar selectors e fluxo de formulário no browser com usuário; corrigir campos de categoria, região, CEP, atributos e login, se necessário.
- Publicação só aceita evidência de mensagem de sucesso mais ID e URL OLX; verificar se o DOM real retorna evidência suficiente.
- Interface de atributos é JSON livre, não formulário dinâmico OLX. CEP/localização ainda dependem de perfil ou campos detectados; campo não preenchido suspende antes do submit.
- CAPTCHA durante formulário fecha a janela e exige intervenção/reconexão; não há resume de sessão do browser durante captcha.
- Implementar update, sync/importação, ingestão de chat por webhook, envio externo, IA de imagens/preço/resposta/diagnóstico e política completa de estados por campo.
- Fazer validação isolada das migrations 246–251, worker, segurança de egress/browser, isolamento por owner e todos cenários Goal. Nenhum teste ou lint rodou após este incremento.
- Confirmar se conta e categoria doméstica são aceitas no fluxo web da OLX; nenhum teste operacional foi feito.



Validação estática desde a implementação do adapter: lint focal da API e OlxPage passou; TS API sem falhas no código OLX (três falhas Vault nos testes da base); TS web permanece com erros preexistentes Collections/Trello/ListIntegration. Testes de navegador e banco continuam pendentes. Atributos externos via JSON agora são aplicados a controles com label/placeholder exatos; mapeamento real da interface ainda carece de validação.



A publicação doméstica limita até 6 imagens e cada uma a 5 MiB, com soma até 30 MiB; upload local suporta 8 MiB, então imagens maiores ficam armazenadas mas bloqueadas para publicar. Confirmar requisitos atuais no teste funcional.



Migration 252 adiciona CEP opcional do produto (8 dígitos) e a UI/browser tenta preencher o campo correspondente. Confirmar a rota/label no formulário OLX real; o valor não é fornecido à IA. Migration sem aplicação no banco.

## Estado substitutivo após incremento 4 — 2026-12-15

Os itens históricos acima descrevem fases anteriores e ficam preservados como registro. O estado atual é:

### Implementado no código, ainda sem validação funcional

- Worker registrado no módulo Rumo; publicação, atualização, sync público, ledger idempotente, lease, recuperação inconclusiva, limite de tentativas, conciliação e notificações.
- Browser Playwright visível para publicação/edição; pode aguardar desafio humano por até cinco minutos. Após submit incerto não tenta de novo.
- Sync público extrai apenas título, descrição, preço e disponibilidade quando os metadados estão disponíveis. Snapshot fica separado e não substitui cadastro local. `partial` significa que a OLX não expôs todos os dados comparáveis.
- OAuth OLX, token criptografado, configuração de webhook, recepção deduplicada e envio de rascunhos com confirmação do usuário.
- Sugestão de resposta de chat sem envio automático; usuário revisa, salva como rascunho e confirma o envio em ação separada.
- Análise de até três imagens de produto com modelo capaz, sem persistência automática das sugestões.

### Dependências externas e validação manual

1. Registrar a aplicação integradora com a OLX e configurar `OLX_CLIENT_ID`, `OLX_CLIENT_SECRET` e `RUMO_OLX_REDIRECT_URI`; a URI deve ser idêntica à aprovada pela OLX. A página oficial descreve registro e OAuth: https://developers.olx.com.br/anuncio/api/oauth.html.
2. Configurar `RUMO_OLX_WEBHOOK_ORIGIN` com a URL HTTPS pública, cujo caminho termina em `/olx/inbound/<segredo>`. A URL inteira precisa ter no máximo 100 caracteres. Configure `ORBIT_TRUSTED_PROXY_CIDRS` corretamente se houver proxy e, se a origem OLX mudar, ajuste `RUMO_OLX_WEBHOOK_SOURCE_IPS`. O limite padrão documentado é 54.162.151.93. A OLX descreve webhook, payload e allowlist em https://developers.olx.com.br/chat/receive_message.html.
3. O titular deve autenticar a conta no navegador OLX visível e concluir 2FA/CAPTCHA. Se CAPTCHA de publicação/edição aparecer, resolver na janela aberta dentro da espera; se a operação vencer ou o resultado pós-submit ficar incerto, conciliar manualmente.
4. Aplicar migrations 246–254 em ambiente autorizado. Nenhuma foi executada nesta retomada.
5. Validar seletor, categorias, atributos, upload, confirmação, update e sync público numa conta/categoria permitida. Nenhuma operação real foi executada.
6. Confirmar webhook e envio de chat com uma conversa de teste autorizada; a API oficial responde `200` ao envio e usa webhook para entrada: https://developers.olx.com.br/chat/send_message.html.

### Lacunas técnicas remanescentes

- Não há coleta/curadoria de comparáveis de mercado, faixa de preço baseada em amostra rastreável, ou distinção entre preço pedido e preço de venda; por isso não é apresentada recomendação de preço automática.
- Categorias e atributos são preenchidos manualmente; catálogo dinâmico de categorias por conta/categoria ainda não foi conectado.
- O browser OLX usa seletores inferidos e ainda não validados; sync público depende de JSON-LD/OG e pode retornar `partial`/`inconclusive`.
- A sincronização não edita campos locais e não importa nem descobre anúncios não vinculados; ela registra o snapshot e sinaliza divergência.
- Métodos de autoupload do `OlxClient` ainda não estão conectados ao fluxo de publicação; publicação/edição atual usa browser visível. Cobertura oficial pode ser restrita a categorias/contas aprovadas.
- Diagnóstico IA agora usa somente o código de erro e campos operacionais permitidos, sem logs/segredos; não foi testado com modelo. Não há testes funcionais, DB isolado, browser real, publicação, chat ou OAuth validados.



## Estado vigente após incremento 5 — 2026-12-15

As listas históricas acima registram fases anteriores e não descrevem a implementação atual. O código implementável nesta retomada está presente; status agora:

- Sincronização pública manual e agendada por anúncio já vinculado: implementada em código; configuração 0 ou 15–10080 min; consulta não altera campos locais. Não validada com banco ou OLX.
- Registro/remoção de referência pública de preço e resumo determinístico por região/condição: implementados em código. A captura é manual, não há crawler/descoberta automática; resultados são preços pedidos.
- Resposta 404 diferenciada de falhas: implementada sem remover dados locais.
- ESLint focal API e UI passou antes dos últimos ajustes de tipos; o tsc apontou erros novos no código destas mudanças e eles foram corrigidos. Repetir ESLint + tsc focal agora para fechar a revisão estática.

### Pendências que exigem ambiente externo/ação manual

1. Aplicar migrations 246–256 em banco autorizado e revisar o plano/backup conforme rotina do ambiente. Elas não foram executadas nesta tarefa.
2. Abrir a tela OLX, conectar a conta e concluir manualmente 2FA/CAPTCHA; confirmar armazenamento cifrado, renovação e alerta de sessão expirada. Não foram usados credenciais ou navegador nesta tarefa.
3. Validar formulário, seletores, campos e publicação/edição em categoria permitida. Nenhum anúncio real foi publicado ou alterado.
4. Registrar aplicação OAuth com a OLX, cadastrar variáveis secretas no ambiente seguro, autorizar escopos, confirmar webhook HTTPS e fazer teste de conversa autorizada. Nenhuma mensagem foi enviada nem webhook real exercitado.
5. Validar cronologia/fila de sync e registro de referências em banco isolado; checar leitura pública, diferença de snapshot e 404 sem alterações destrutivas.

Instrução de validação: após provisionar migrations e configurar ambiente autorizado, abrir Rumo > OLX, configurar intervalo >0, registrar URL pública de anúncio comparável com preço/condição/região, conferir agrupamento e mediana, conectar conta manualmente, validar primeiro sync e estados em Operações. Fazer publicação, edição e mensagem somente em anúncio/conversa de teste autorizados e reconciliar toda resposta ambígua antes de nova tentativa.


### Estado estático final desta retomada

Reexecução após as correções: ESLint focal API/Spider e `OlxPage.tsx` aprovados; TSC API sem erros em Spider/OLX (três erros remanescentes em specs Vault); TSC web permanece bloqueado pelos tipos gerados Collections e contratos Trello/ListIntegration em componentes alheios à página OLX. Nenhum teste automatizado ou funcional foi executado.

O caminho de sync público passou a usar o helper genérico Spider com DNS pinado, HTTPS, host exato, 10 s e limite de 1 MiB, sem iniciar Chromium. A automação de publish/update segue autenticada e visível.

A mediana determinística agora pode ser copiada como referência ao valor pretendido após amostra de pelo menos três anúncios por região/condição. Isso não substitui validação de suficiência de comparabilidade, origem manual e confirmação/salvamento da pessoa usuária.


### Vínculo/importação segura

Implementado vínculo de URL pública a rascunho já ligado ao produto e sync manual para capturar snapshot. A titularidade do anúncio não pode ser provada pela URL pública; a aplicação deixa explícito que o titular deve selecionar o produto/rascunho correto. A leitura não altera campos locais. Verificar em uma conta real que a página pública permite extração de metadados.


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


### Verificação final após vínculo de anúncios

Lint API Rumo + Spider, lint Forge Spider e lint UI passaram. TSC API não aponta o código OLX/Spider e conserva somente três erros Vault. TSC Web permanece bloqueado por Collections/Trello/ListIntegration fora da tela OLX. Sync e comparáveis estão owner-scoped no código. Nenhuma suíte, integração, banco ou sessão foi exercitada.
