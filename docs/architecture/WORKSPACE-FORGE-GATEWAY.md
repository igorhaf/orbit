# Gateway privado Workspace ↔ Forge

O Workspace é a interface de demanda e acompanhamento. Toda execução de desenvolvimento acontece no Forge, sem iniciar worker de código no runtime Workspace.

## Planejamento pelo painel Codex

O painel Workspace encaminha criação, consulta, turnos de texto e interrupção ao Forge. A sessão fica vinculada ao ator real, ao ambiente, ao quadro e ao projeto de IA padrão autorizado desse quadro. Não se usa ambiente como `ai_project_id` nem se recorre a um projeto genérico. O Forge consulta a conta e as permissões em seu próprio banco e resolve o destino somente pelo mapeamento explícito de IDs de projeto. Cada consulta ou turno revalida a associação da conversa ao quadro e ao destino; vínculo antigo ou alterado falha fechado. Simulação ROOT e personificação são rejeitadas.

O endpoint privado `POST /internal/workspace/codex` usa HMAC-SHA-256 sobre protocolo, método, caminho, audiência, expiração, nonce, ID de requisição e hash dos bytes originais. O Forge consome o nonce antes de decodificar o JSON. Repetir o nonce resulta em 409. O cliente rejeita redirecionamentos e não encaminha cookies ou JWT. O gateway recusa cabeçalhos de simulação e personificação.

O Forge inicia o app-server de planejamento com aprovação desabilitada, MCP vazio e ambiente de subprocesso por allowlist. O app-server pode inspecionar os arquivos do projeto, mas cada conversa usa `sandbox=read-only`, sem aprovação de escrita; `code_mode_host` permanece habilitado. Assim, a conversa consegue consultar o repositório sem editar arquivos ou despachar uma execução. A associação de sessão ao projeto de origem fica no Workspace; a conversa remota fica no Forge.

No painel, a conversa de planejamento é separada da reconciliação de demandas. O seletor lista os ambientes e seus quadros; iniciar conversa fica indisponível quando o quadro não tem projeto de IA padrão autorizado. A reconciliação continua apresentando os balões de cartões e seu checkbox de execução direta. A conversa não altera cartões nem executa código; para isso, use a reconciliação ou um cartão despachado ao Forge.

## Execução de cartões

`POST /cards/:id/runs` recebe a revisão esperada de Desenvolvimento. O Workspace valida a faceta, seus critérios e o escopo de escrita configurado e compila o conteúdo técnico autorizado. O tipo legado do cartão não condiciona o despacho. A faceta Gestão não entra implicitamente no prompt. O registro transacional guarda a revisão do cartão, a revisão e o hash da faceta e as referências do manifesto. Após a transação, o Workspace confere a revisão e o hash da faceta novamente antes de chamar o Forge e retorna 409 se houver divergência. O Forge recebe o prompt compilado, a identidade do run, os hashes e o diretório relativo. A raiz física é resolvida pelo projeto Forge correspondente no mapeamento de IDs.

O Forge autentica o despacho, valida a conta, permissões, projeto mapeado, contrato do snapshot e fingerprint, e grava uma fila durável em seu banco. O run mantém o mesmo UUID de origem para idempotência, sem criar cartão sombra. Antes de executar e novamente dentro do lease físico, imediatamente antes de chamar Codex, o Forge pede ao Workspace uma autorização HMAC. O Workspace revalida ator, acesso ao cartão e projeto, estado do plugin, configuração, revisão atual do cartão, revisão e hash atuais de Desenvolvimento, integridade do manifesto, hash do prompt e compatibilidade das fontes. Qualquer mudança ou indisponibilidade interrompe a execução.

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

As oito APIs consumidoras passaram por TypeScript. As suítes anteriores do Workspace e Forge e os testes focados do gateway e da fila também passaram. Na verificação mais recente informada, a API Forge passou 430 testes, lint e typecheck; o `shared check` passou sem drift, com sete locks e `@orbit/core-source` 1.17.161. Após Forge, o gate Core verificou 65 plugins, com zero diagnósticos, 387 testes aprovados, 2 ignorados e build Adope aprovado. A migração Forge gerou e verificou um backup local criptografado; o envio à cópia em nuvem ficou pendente pelo modo local-only de desenvolvimento.

Os processos locais Workspace e Forge foram recompilados e reiniciados. `/health` retornou 200 nos dois serviços. Um payload assinado e intencionalmente incompleto percorreu cada direção do gateway e recebeu 400 da validação de negócio, confirmando autenticação e roteamento sem iniciar uma execução Codex real. A sondagem encontrou e corrigiu um erro no callback Workspace: os headers de sucesso eram enviados antes da autorização terminar, o que encerrava o processo quando a autorização era recusada. Um teste de regressão agora verifica a resposta de erro sem encerrar o servidor. Configuração local de origem, chave e mapa permanece em arquivos `.env` ignorados pelo Git.

## Evidência de execução real

Foi registrada uma execução pelo gateway para o card `cfcea339-15e6-4aca-96ba-73271a01d03f`, revisão 3, run `aace6568-2a06-45ac-99eb-75ed6fc67598`, com agente `forge-reconciler`/Codex, projeto Workspace `b7f09199-8f71-4735-b13c-a1fb6af8e074`, manifesto `e278cf59-23c3-4b29-9cd6-9c129d622626` e `write_scope` de 53 arquivos. Esses identificadores registram a execução e seu contexto; não demonstram por si só publicação, recuperação ou todos os fluxos funcionais do console.
