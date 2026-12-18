# Fluxos — parcial

Produto e anúncio são salvos pelo serviço do Rumo no escopo do proprietário. O anúncio começa como rascunho. O `runWebWorkflow` recebe um adaptador injetado, valida plano e destino, e classifica erros após submit como inconclusivos, sem repetição automática; ele não tem browser nem ligação com OLX. Conclusão das etapas não prova resultado externo.

## Sessão interativa (implementação não validada em runtime)

A ação conectar abre um navegador visível no host da API Rumo; o usuário faz login e 2FA na janela e confirma o retorno na tela do Rumo. O código captura apenas cookies e origens OLX, cifra com o mecanismo do cofre e grava no banco Rumo por usuário. A verificação periódica usa requisição sem janela a cada intervalo configurado (padrão 30 min, faixa 5–1440). 401 ou redirecionamento para host de autenticação conhecido é tratado como sessão expirada; sucesso HTTP isolado, erros de rede e desafios são inconclusivos. Não há prova suficiente neste código para marcar a sessão como válida. Alertas de transição para expirado usam `PluginNotifications.publish` e o sininho existente. Migração `249_rumo_olx_session.sql` não aplicada; teste com conta OLX e browser visual não realizado.


## Estado atualizado da sessão

Fluxo: usuário autorizado solicita conexão → API abre Chromium visível no host da API → usuário conclui autenticação/2FA → complete cifra cookies/origins OLX → API consulta /anuncios sem seguir redirects → classifica valid/expired/unknown → job periódico repete conforme intervalo → transição para expired envia notificação Core. Cookie não é retornado à UI/IA/logs. A URL e a classificação foram documentadas a partir da navegação pública; conta, desafios e expiração reais não foram exercitados.

## Fluxo que permanece ausente

Não há worker OLX registrado no main.ts, adaptador de browser/OLX conectado, endpoint de criação de operação, envio de chat ou sincronização. operation-ledger.ts e worker.ts estão isolados; sem adapter, o worker só poderia marcar ADAPTER_UNAVAILABLE. O chat local mostra somente conversas já registradas e rascunhos.



## Incremento 3 — publicação e conciliação

Usuário salva anúncio e imagens selecionadas → botão Publicar exige confirmação explícita → API verifica sessão positiva, prontidão, proprietário e request_id → ledger cria operação única → worker obtém lease e relê anúncio, produto e imagens sob owner → Playwright visível limita navegação a HTTPS *.olx.com.br → confere sessão autenticada, seleciona categoria e preenche formulário → anexa imagens selecionadas → valida campos obrigatórios visíveis → clique no envio é tratado como fronteira de possível efeito externo → só URL OLX + ID externo e mensagem de sucesso permite concluir localmente. Erro depois dessa fronteira se torna inconclusivo e não é repetido. Operação pré-submit sem efeito vira intervention e pode ser repetida até 3 tentativas. A pessoa pode reconciliar inconclusivos informando resultado observado na OLX. Conclusão positiva gera notificação pelo contrato do Core.

Atualização, sync e chat não são executados por este adapter; o controller recusa update/sync. CAPTCHA anterior ao submit vira intervenção; depois do submit vira inconclusivo. O navegador fecha após cada tentativa, então resolução interativa de CAPTCHA na tela da operação ainda é limitação.

## Adendo 2026-12-15

### Login OAuth oficial e chat

1. Usuário pede autorização; API cria state aleatório, hash no banco e expiração de dez minutos.
2. Browser do usuário segue para a autorização OLX; callback validado troca o code e grava o token cifrado.
3. Usuário ativa o webhook; OLX envia mensagens para rota pública protegida por secret aleatório, IP allowlist e rate limit.
4. Ingestão associa `listId` à listagem do mesmo owner, faz upsert da conversa e deduplica por `messageId`; a notificação Core é publicada somente para nova mensagem.
5. IA pode preparar sugestão não enviada. Mensagem salva como draft só é enviada após clique e confirmação; erro/timeout após dispatch não é repetido e requer conciliação.

### Edição e sincronização de anúncio

Edição abre o anúncio vinculado, preenche campos e imagens e espera evidência de alteração. Sync visita apenas URL HTTPS OLX com ID igual ao vínculo, bloqueia hosts fora da OLX, lê metadata pública e compara o snapshot; nunca sobrescreve os campos locais. Falha de metadata resulta em estado operacional inconclusivo/atenção.



## Sync periódico e comparação determinística (2026-12-15)

O worker acorda a cada 15 s, encontra até 20 anúncios vinculados cujo intervalo configurado venceu, ignora os que já têm operação ativa ou inconclusiva, insere operação sync com chave nova e atualiza marca temporal dentro da mesma instrução. A consulta executada pelo adapter só atualiza o snapshot OLX; campos locais permanecem como estavam. Se a URL responder 404, marca vínculo como não localizado e notifica sem remover o anúncio local. Falhas diferentes não recebem essa classificação.

Para evidência de preço, o titular registra manualmente anúncio público, condição e região. O backend calcula min/mediana/max por região na janela de 90 dias, sem combinar localidades distintas e sem atualizar preço pretendido. Não há crawler ou descoberta automática nesta versão.


### Associar anúncio já existente

1. Usuário salva/seleciona rascunho ligado ao produto local.
2. Informa URL HTTPS OLX no editor.
3. API valida host/ID, titularidade do rascunho, duplicidade e ausência de operação ativa; persiste somente o vínculo com `pending_verification`.
4. Usuário inicia sync de leitura. O Spider consulta a URL com DNS pinado.
5. Snapshot separado é comparado ao rascunho; estado externo só vira `published` após leitura válida. Divergência é exposta sem copiar valores sobre o local.
6. 404 fica `not_found`; cadastro local não é apagado.
