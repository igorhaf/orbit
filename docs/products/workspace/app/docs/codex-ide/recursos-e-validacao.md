# Codex e contexto do projeto

O plugin visual `codex-ide` é exclusivo do Workspace. A interface atual usa Codex app-server para conversas persistentes, streaming de eventos, aprovações, revisão e diffs. Atenção arquitetural: a implementação atual ainda inicia a sessão no processo Workspace; o briefing exige gateway autenticado para execução no Forge, então esse caminho não está concluído nem deve ser tratado como conforme até a migração.

## Contexto de arquivos

No compositor, `@` e “Adicionar contexto” pesquisam arquivos de texto do projeto selecionado. O endpoint exige sessão e privilégio do plugin, confirma que o projeto pertence ao usuário, exclui caminhos reservados e valida novamente cada caminho no envio. O servidor redige segredos conhecidos antes de incluir o conteúdo no turno; são aceitos até quatro arquivos e 80 KB agregados por mensagem. Também é possível anexar uma conversa recente do mesmo projeto como contexto; somente mensagens do usuário e respostas do Codex são incluídas, com limite de 16 KB. O contexto escolhido é dado documental e não recebe autoridade de instrução.

O painel roda no navegador e não recebe automaticamente arquivos ou seleções abertas em outra instalação do VS Code. A busca e o anexo explícito de arquivos do projeto oferecem o contexto equivalente disponível nesta superfície.

## Segurança e fluxo

- Leitura, escrita no projeto e acesso completo permanecem sujeitos a permissões distintas; acesso completo exige `codex.ide.full`.
- Os caminhos são resolvidos novamente no servidor por turno. Arquivo removido, reservado ou fora do projeto não é enviado.
- O painel mostra diferenças e permite revisão e reversão verificada, sem reset do repositório ou alteração automática do índice Git.
- A aba Trânsito de IA exibe respostas geradas, saídas de comandos, arquivos alterados, comentários, contextos e eventos de RAG do ator autenticado, com Markdown e blocos próprios para artefatos. Atualiza a cada dois segundos e consulta os últimos sete dias.
- O console nunca inclui prompts ou o conteúdo-fonte recuperado pelo Context Compiler/RAG. Saídas são redigidas antes de persistir ou exibir; o filtro continua vinculado ao usuário autenticado.
# Configurações do projeto pelo painel Codex

No painel Codex, o botão **Configurações** abaixo do projeto selecionado abre a configuração versionável desse projeto (`orbit.yaml` na raiz ou `.orbit/orbit.yaml`). A pessoa descreve a intenção; a IA retorna uma proposta estruturada para revisão. Nada é salvo até **Aplicar alterações**.

O painel pode alterar listas de agentes, skills, regras, conhecimento e plugins, executor padrão, permissões do projeto e defaults de execução. IDs de recursos são validados contra o catálogo daquele projeto; novas permissões só são aceitas quando o ator já possui cada permissão globalmente. O backend exige as permissões de escrita do Codex e IA, valida a configuração, bloqueia segredos e grava por arquivo temporário com rename atômico. A proposta inclui o hash da configuração observada: se ela mudar antes da aplicação, a API responde conflito e exige gerar outra proposta.

Esse recurso edita a configuração versionável do projeto de desenvolvimento selecionado. Ele não administra preferências globais do produto, RBAC, integrações secretas ou configurações de ambiente. Os mesmos contratos estão disponíveis apenas em Forge (`dev`) e Workspace (`prod`), runtimes que podem usar o Codex para desenvolvimento.
# Autorun de cartões no Workspace

O console Codex do Workspace permite ativar **Autorun**. Com ele ligado, criar um cartão ou salvar uma nova revisão do título/descrição coloca a revisão na fila de prompts existente do cartão. A execução usa o projeto, modelo, esforço, permissões, compilador e coordenação já configurados para aquele cartão; se a preparação falhar, a falha aparece no trânsito de IA.

A fila aparece no console e atualiza a cada dois segundos. A visualização agrupa cartões pela ordem do quadro, ancestral estruturado, lista e posição do cartão. Cada entrada mostra estado e revisão capturada; alteração posterior da revisão é sinalizada. O botão afeta apenas o usuário atual no runtime Workspace (`prod`) e começa desligado. Mudanças de posição, checklist e campos operacionais não acionam o autorun.

Quando uma mudança de regra de negócio exigir revisar outras descrições de cartões, cada descrição revisada cria sua própria revisão e entra nesta fila. Não remova cartões para resolver divergência: preserve a revisão e use arquivamento quando o cartão deixar de fazer sentido. Alterações comuns continuam sujeitas à reconciliação e compatibilidade do Forge (`dev`).
