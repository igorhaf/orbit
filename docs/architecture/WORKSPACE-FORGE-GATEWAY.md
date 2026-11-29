# Gateway privado Workspace ↔ Forge

O Workspace é a interface de demanda e acompanhamento. Toda execução de desenvolvimento acontece no Forge, sem iniciar worker de código no runtime Workspace.

## Planejamento pelo painel Codex

O painel Workspace encaminha criação, consulta, turnos de texto e interrupção ao Forge. A sessão e o projeto são autorizados no Workspace e vinculados ao ator real. O Forge consulta a conta e as permissões em seu próprio banco e resolve o destino somente pelo mapeamento explícito de IDs de projeto. Cada consulta ou turno revalida a associação da conversa ao destino. Simulação ROOT e personificação são rejeitadas.

O endpoint privado `POST /internal/workspace/codex` usa HMAC-SHA-256 sobre protocolo, método, caminho, audiência, expiração, nonce, ID de requisição e hash dos bytes originais. O Forge consome o nonce antes de decodificar o JSON. Repetir o nonce resulta em 409. O cliente rejeita redirecionamentos e não encaminha cookies ou JWT. O gateway recusa cabeçalhos de simulação e personificação.

O Forge inicia o app-server de planejamento em modo somente leitura, com aprovação desabilitada, MCP vazio, ferramentas de execução desabilitadas e ambiente de subprocesso por allowlist. A associação de sessão ao projeto de origem fica no Workspace; a conversa remota fica no Forge.

## Execução de cartões

`POST /cards/:id/runs` prepara no Workspace o cartão, a revisão monotônica, as permissões, o contexto compilado e seu manifesto. Em uma transação local, registra o run e um fingerprint do snapshot. O Workspace envia ao Forge somente o prompt compilado, o diretório relativo, o ator e as referências/hash do manifesto; a raiz física é resolvida exclusivamente pelo projeto Forge correspondente no mapeamento de IDs.

O Forge autentica o despacho, valida a conta, permissões, projeto mapeado, contrato do snapshot e fingerprint, e grava uma fila durável em seu banco. O run mantém o mesmo UUID de origem para idempotência, sem criar cartão sombra. Antes de executar e novamente dentro do lease físico, imediatamente antes de chamar Codex, o Forge pede ao Workspace uma autorização HMAC. O Workspace revalida ator, acesso ao cartão e projeto, estado do plugin, configuração, revisão atual, conteúdo do cartão, integridade do manifesto, hash do prompt e compatibilidade das fontes. Qualquer mudança ou indisponibilidade interrompe a execução.

O worker Forge executa somente ações Codex autorizadas, na raiz mapeada do Forge, com o coordenador físico do Core e o supervisor compartilhado. Se houver `context.write_scope`, o Forge verifica o escopo depois do executor. O Workspace consulta status, etapa, logs, resultado e cancelamento pelo gateway autenticado e grava a projeção no histórico local para a interface. O Workspace não inicia processo Codex.

As execuções com checkout isolado solicitado retornam conflito até existir provisionamento de worktree no Forge vinculado ao snapshot de origem. Não há fallback silencioso para checkout compartilhado. Configurações com executor de plugin ou integrações ainda são recusadas no Workspace porque não há conciliação do estado de conexão dessas integrações no Forge.

## Proteções e estados

- O gateway de execução do Forge aceita payloads JSON de até 1 MiB, rejeita sessão de usuário, cookies, redirecionamentos e nonces repetidos.
- O callback privado `POST /internal/forge/workspace-run` exige HMAC e nonce próprio no banco Workspace; JWT, cookies e cabeçalhos de simulação/personificação são rejeitados.
- `run_enqueue` é idempotente por UUID de origem e pelo fingerprint completo; reutilizar o mesmo UUID para conteúdo ou projeto diferente falha.
- `run_read` e `run_cancel` restringem leitura e cancelamento ao ator e ao projeto Forge mapeado.
- Status e logs operacionais retornam pelo Workspace sob as permissões do cartão. Prompts e corpos de contexto não são adicionados ao feed geral de atividade.
- Perda de ownership, conexão ou lease falha a execução. Marcadores físicos de quarentena nunca são removidos automaticamente.

## Configuração local e implantação

Os dois serviços precisam compartilhar uma chave aleatória de serviço com pelo menos 32 bytes, guardada fora do Git. O Workspace configura `ORBIT_FORGE_CODEX_ORIGIN`; o Forge configura `ORBIT_WORKSPACE_CODEX_ORIGIN` e `ORBIT_FORGE_CODEX_PROJECT_MAP`. O mapa relaciona UUIDs de projetos Workspace a projetos Forge e não concede permissões. Contas, acesso e permissões continuam sendo verificados em cada banco isolado.

No desenvolvimento local, as origens loopback HTTP só são aceitas com `ORBIT_ENV=development` e as flags de loopback correspondentes. Em produção, use HTTPS privado com certificado confiável e restrições de rede. Segredos e origens de produção devem ser provisionados no host, sem reutilizar a chave local.

As migrações `228_workspace_codex_runs.sql` (Forge) e `228_forge_run_authorization.sql` (Workspace) criam, respectivamente, a fila/logs remotos e a tabela de replay do callback. Ambas foram aplicadas nos bancos locais isolados; o gateway de planejamento continua usando a tabela Forge já criada na migração 227.

As oito APIs consumidoras passaram por TypeScript. As suites completas do Workspace e Forge passaram anteriormente (401 e 414 testes); os testes focados atuais do gateway e da fila também passaram em ambos. O `shared check` passou na versão `@orbit/core-source` 1.17.132. A migração Forge gerou e verificou um backup local criptografado; o envio à cópia em nuvem ficou pendente pelo modo local-only de desenvolvimento.

Os processos locais Workspace e Forge foram recompilados e reiniciados. `/health` retornou 200 nos dois serviços. Um payload assinado e intencionalmente incompleto percorreu cada direção do gateway e recebeu 400 da validação de negócio, confirmando autenticação e roteamento sem iniciar uma execução Codex real. A sondagem encontrou e corrigiu um erro no callback Workspace: os headers de sucesso eram enviados antes da autorização terminar, o que encerrava o processo quando a autorização era recusada. Um teste de regressão agora verifica a resposta de erro sem encerrar o servidor. Configuração local de origem, chave e mapa permanece em arquivos `.env` ignorados pelo Git.
