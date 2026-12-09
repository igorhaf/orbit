# Matriz de paridade do Codex IDE

**Referência congelada para esta revisão:** extensão `OpenAI.chatgpt` versão `26.51201.41126`, publicada no Visual Studio Marketplace e observada em 2026-12-07. A versão foi lida da página pública do Marketplace no momento da auditoria; não significa que essa seja uma versão instalada ou homologada localmente. A comparação usa a [página oficial da extensão](https://marketplace.visualstudio.com/items?itemName=OpenAI.chatgpt), a [documentação oficial Codex IDE](https://learn.chatgpt.com/docs/codex/ide) e as implementações atuais em `workspace/app/apps/web/plugins/codex-ide/Sidebar.tsx` e `workspace/app/apps/api/src/plugins/codex-ide/`.

## Critério

- **Demonstrado:** existe implementação e evidência funcional específica registrada no relatório de execução.
- **Parcial:** há uma capacidade próxima, mas sem o comportamento equivalente completo ou sem prova end-to-end.
- **Ausente:** não há implementação identificada no console atual.
- **Não homologado:** contrato/controle existe, mas não foi exercitado com o executor real.

A versão de referência é deliberadamente fixa para que comparações futuras sejam repetíveis. Uma atualização da extensão exige uma nova revisão da matriz e não altera retroativamente esta auditoria.

## Matriz

| Capacidade da referência | Equivalente na Orbita | Autoridade esperada | Situação e evidência |
| --- | --- | --- | --- |
| Contexto do editor: arquivos abertos, seleção e conversas recentes | Manifesto autorizado por cartão/turno; contexto manual do editor ainda não identificado | Workspace seleciona fontes; Forge valida o contexto recebido | **Parcial.** O contexto atual parte da demanda e das fontes aprovadas. Não há evidência de leitura automática dos arquivos abertos, seleção do editor ou inclusão de conversa recente. |
| Comportamento de envio pelo composer | Envio de reconciliação no console | Workspace persiste a solicitação; Forge mantém a execução | **Ausente como configuração.** Não há opção equivalente para escolher o comportamento de Enter e envio com modificador. |
| Fila de mensagens seguintes ou direcionamento da conversa | Fila de cartões e pedidos de reconciliação | Workspace apresenta a fila; Forge serializa execuções | **Parcial.** A fila de cartões não equivale à fila de mensagens de uma conversa Codex. Não foi identificado modo de direcionar uma mensagem para a execução ativa. |
| Entrega de revisão no editor | Balões de cartões e modal de revisão | Workspace apresenta mudanças; Forge fornece artefatos | **Parcial.** O console entrega alterações de demanda em balões. A configuração de entrega/revisão de código no editor não está implementada. |
| Transferir tarefa longa para execução na nuvem | Nenhum fluxo correspondente identificado | Forge/host com identidade e permissões preservadas | **Ausente.** Não foi identificada transferência de sessão ou tarefa para execução remota equivalente. |
| Configurações de inicialização, localização e integração com o editor | Configurações próprias do console Orbita | Workspace UI e serviço autorizado | **Ausente.** Não foram encontrados equivalentes para inicialização da extensão, idioma ou configurações específicas do editor. |
| Configurações compartilhadas de modelo, esforço e permissões | Roteamento e permissões do host Forge | Forge aplica capacidades autorizadas à execução | **Parcial.** O Forge é a autoridade adequada, mas a interface não oferece seleção funcional demonstrada nem confirma a configuração efetiva do executor por conversa. |
| Painel lateral com conversa contextual | Aba Codex lateral do Workspace, limitada ao ambiente/projeto escolhido | Workspace autentica e limita; Forge executa | **Parcial.** Painel existe e browser autenticado confirmou Gastro no catálogo. O fluxo atual prioriza reconciliação de cartões, não uma sessão Codex completa equivalente. |
| Nova conversa e histórico recuperável | Envio de solicitação com histórico de reconciliações persistido e replay | API Workspace, persistência por ator/ambiente | **Parcial.** Pedido e resultado persistem e são recuperados; não existe conversa completa com threads/turns equivalentes demonstrada. |
| Continuar sessão/thread | Retomada explícita de execução Forge após reabrir | Forge preserva run; Workspace retoma por identidade idempotente | **Parcial.** Retoma um run associado à reconciliação; continuidade de thread do agente não demonstrada. |
| Compactar conversa | Comando `compact` declarado no inventário de tipos | Executor de IA autorizado | **Ausente.** O comando é apenas uma entrada declarativa; não há ação correspondente no painel/API. |
| Ramificar conversa | Comando `fork` declarado no inventário de tipos | Executor de IA autorizado | **Ausente.** Sem fork de sessão/thread implementado. |
| Planejar antes de editar | Plano estruturado de reconciliação contextual dos cartões | API Workspace valida cobertura; gravação via API autorizada | **Parcial.** Há plano/revisão de cobertura para cards, mas não há turno geral de planejamento Codex nem controles de aprovação equivalentes. |
| Revisar mudanças | Revisão de cartões impactados e inspeção de revisão de conteúdo | Workspace/Core para cartões; Forge para artefatos | **Parcial.** Revisão contextual existe; revisão de alterações locais Git/artefatos no console não está demonstrada. |
| Escolher modelo e esforço | Nenhum seletor funcional identificado no painel | Forge publica capacidades realmente suportadas | **Ausente.** Tipos declaram comando, mas o painel não oferece seleção conectada a uma execução. |
| Permissões e modos de acesso | Ambiente/projeto, permissões Workspace e `write_scope` do run | Workspace autentica; Forge revalida e executa | **Parcial.** Escopo e autorização são preservados pelo fluxo de execução; controles de modo de acesso por sessão não estão presentes. |
| Aprovações e perguntas pendentes | Ações de aprovação/pergunta do executor | Forge persiste solicitação; Workspace reautoriza resposta | **Ausente no console.** A API bloqueia a ação de aprovação enquanto indisponível; não há UI de pergunta/aceite/rejeição homologada. |
| Skills do projeto | Skills autorizadas do host | Forge resolve e aplica skills no contexto permitido | **Ausente no console.** O comando existe apenas no inventário declarativo; consulta/seleção não foi identificada. |
| Servidores e ferramentas MCP | MCP opcional e restrito por capability | Forge/host concedem capability por execução | **Ausente no console.** Não anunciar como suportado; o Context Bridge não é MCP homologado. |
| Estado de sessão, projeto e contexto | Ambiente selecionado, resumo da recuperação e manifesto | Workspace entrega metadados autorizados; Forge é fonte do run | **Parcial.** O console mostra ambiente, candidatos e hash de manifesto; não mostra estado completo da sessão Codex. |
| Streaming de mensagens, ferramentas e comandos | Console de logs do run Forge com paginação por cursor | Forge persiste eventos; Workspace os apresenta | **Parcial.** Logs de execução podem ser consultados e retomados; browser usou endpoint simulado, sem streaming real de provider, itens de ferramenta ou mensagens do agente. |
| Anexar/remover imagens | Sem controles de anexos identificados | Workspace valida; Forge/executor declara suporte | **Ausente.** |
| Acrescentar arquivo, trecho ou conversa ao contexto | Recuperação autorizada de cartões/manifesto; seleção manual de arquivo não identificada | Workspace aprova fontes; Forge valida checkout e contexto | **Parcial.** Contexto aprovado de cards é recuperado; picker de arquivo/seleção de trecho equivalente não existe no console identificado. |
| Ver diff por arquivo e pedir alteração | Links de cartões; diff de revisão em modal no produto | Forge produz artefato; Workspace abre modal autorizado | **Parcial.** O histórico autenticado de um cartão real abriu o modal do diff de um run real, conforme a evidência abaixo. Permanecem pendentes a demonstração por cada origem (console Codex e card), teclado e restauração de foco nesse fluxo, revisão geral Git e paridade total. |
| Descartar/reverter mudanças | Ação de undo restrita no plugin IDE; run cancel pode ser pedido | Forge valida estado do artefato e autoria | **Parcial.** Cancelamento de run existe; ação de descarte/reversão de diff pelo console não foi demonstrada. |
| Cancelar execução | Botão “Cancelar execução” do run encaminhado | Forge executa cancelamento após autorização | **Parcial.** Há chamada para cancelamento do run; interação com executor real e reabertura/replay não foram homologadas. |
| Erros e reconexão | Histórico de reconciliação, estado do run e retomada explícita | Forge guarda evidência; Workspace reconsulta por cursor/chave | **Parcial.** Persistência/replay e retomada explícita têm teste de banco e browser com fixtures; interrupção real em gateway/provider não foi exercitada. |
| Dois modos da Orbita: somente reconciliar / reconciliar e executar | Checkbox desmarcado por padrão; balões; execução explícita Forge | Workspace grava pedido/modo; Forge despacha cartão técnico atual | **Parcial.** O fluxo browser autenticado Workspace → Forge com provider real, registrado no relatório, demonstrou somente reconciliação (`cf48f625-ebe2-4650-9804-1df3027209be`, card `TEST-d5f5f4b1` v3 → v4, `execute_requested=false`, zero `card_runs`) e modo direto (`276f608f-85a7-43bd-b48e-1231c7feb4d3`, mesmo card v5 → v6, `execute_requested=true`, exatamente um run `success` `645984cf-dfa3-42f7-bf90-918b1a61c936`). No modo direto, o replay autenticado após reload mostrou o balão antes dos logs, sem POST duplicado. Permanecem pendentes o diff consultável no modal para esse cartão e a homologação dos demais cenários e capacidades. |
| Conversa de planejamento persistente | Sessões, seleção por ambiente/quadro, envio, leitura de turnos e interrupção | Workspace autoriza o vínculo ambiente → quadro → projeto; Forge mantém a sessão e responde em sandbox read-only | **Parcial.** A ponte autenticada e a UI foram conectadas e têm testes de contrato; sessão com provider real e mapeamento Forge configurado ainda não foi homologada. |

## Conclusão da revisão

O console da Orbita tem valor próprio na reconciliação/versionamento de demandas, mas ainda não demonstra paridade funcional com a extensão Codex de referência. A declaração de paridade deve permanecer **não atingida** até implementar ou decidir explicitamente cada diferença, ligar as opções às capacidades reais do Forge e completar testes end-to-end sem fixtures para os fluxos aprovados. Controles de modelo, permissão, MCP, ferramentas, anexos e diffs não devem aparecer como disponíveis enquanto a autoridade correspondente não estiver implementada e validada.

## Evidências vinculadas

- `docs/project/PROJECT-SPECS-EXECUTION-REPORT.md` — testes e limites observados em 2026-12-07.
- O antigo `workspace/app/apps/web/plugins/codex-ide/types.ts` continha apenas tipos e uma lista de comandos sem consumidores. Foi removido após busca de referências no plugin Workspace; essa lista não era implementação executável.
- `workspace/app/apps/web/plugins/codex-ide/Sidebar.tsx` — reconciliação, balões, encaminhamento ao Forge e consulta de logs.
- Página do [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=OpenAI.chatgpt) — versão e apresentação pública da extensão.
- [Documentação oficial Codex IDE](https://learn.chatgpt.com/docs/codex/ide) — orientação do produto e uso da extensão.
- A documentação oficial do Codex IDE também descreve contexto do editor, revisão de diffs, transferência de tarefas longas e preferências da extensão/editor. As opções e nomes podem mudar entre versões; a matriz acima registra somente as lacunas observadas na versão de referência indicada, sem anunciar essas capacidades como implementadas na Orbita.

### Vínculo do run direto ao histórico

A evidência autenticada informada para a reconciliação `c2ece163-b30c-4aef-95e0-a9ef935106b5` mostrou `runs` vazio ao reabrir, embora o run `f06dd9df-0747-486b-8bbc-afaace884d71` tivesse terminado em sucesso e exibido logs. No primeiro despacho, o estado React ainda não continha a mensagem recém-criada e o fallback usava seu ID temporário na chave. O console agora passa o ID persistido diretamente e bloqueia o despacho se ele estiver ausente; o histórico consulta o run por essa mesma chave e reconsulta seus logs sem iniciar execução. Tentativas para o mesmo cartão conservam a chave.

Runs legados com chave temporária não podem ser associados automaticamente sem evidência inequívoca; esta alteração não os retroassocia. A observação anterior de que a recuperação autenticada após a correção ainda não havia sido validada foi superada pela evidência posterior abaixo.

Segundo a evidência funcional autenticada informada, a reconciliação `276f608f-85a7-43bd-b48e-1231c7feb4d3` concluiu em modo direto pelo fluxo Workspace → Forge → provider e alterou o mesmo cartão de v5 para v6. Criou exatamente um run novo, `645984cf-dfa3-42f7-bf90-918b1a61c936`, com status `success` e chave `codex-console:276f608f-85a7-43bd-b48e-1231c7feb4d3:e45d1d44-95ac-4b37-91e8-c7816bb2a8b5`. A consulta autenticada do histórico retornou o run; após recarregar e reabrir o painel, o balão v5 → v6 precedeu os logs reais do Forge, e logs e status terminal foram restaurados sem novo POST. Foram relatados zero erros de página. O diff consultável em modal para esse cartão e os demais cenários ainda não homologados permanecem pendentes; esta evidência não demonstra paridade geral.

### Diff de run real no histórico do cartão

Segundo a evidência informada, `codex-ide-diff.browser.spec.ts` passou **1/1** com `ORBIT_BROWSER_HISTORY_BOARD_ID=046c6642-5b22-41fc-a764-a33407dbcdb3`, cartão `cb6b416e-1b59-4a64-8c8a-dca1c00ccd4f` e run `bb2dc1d9-bd4c-44b0-98cf-2f42564ed8bb`. A fixture usou sessão ROOT assinada e API/Web locais, abriu o quadro e o histórico verdadeiro do cartão, encontrou o run e recebeu `GET /execution/runs/{id}` 200. Verificou SHA-256 e evidência `available` com caminho de arquivo e conteúdo, abriu **Revisar diff da execução** no modal e registrou zero erros de página. A prova cobre o acesso visual autenticado por esse histórico e run; não comprova cada origem, teclado e restauração de foco, revisão geral Git ou paridade total.

## Reconciliação pós-run

O modo padrão somente reconcilia; o modo direto opcional primeiro apresenta os balões das revisões e despacha ao Forge um cartão técnico elegível, com escolha explícita quando há múltiplos candidatos. Após a drenagem dos logs, a reconciliação pós-run exibe seu estado e balões abaixo deles, independentemente do status técnico. Somente `implement-feature` concluída e `current`, com evidência íntegra, completa e autorizada, pode reconciliar. Falha, evidência insuficiente ou `stale` bloqueiam sem escrita. Replay consulta GET antes de POST e recupera o resultado existente pela mesma identidade idempotente. Revisão inconclusiva exige revisão humana e não autoriza escrita; o fluxo não inicia execução em cascata nem IA de produto para monitoramento.

Esses critérios são contrato, não prova de homologação dos cenários pendentes. O prompt arquitetural puro em `packages/orbit-core/src/orbit-architecture-prompt.ts` é projetado nos quatro runtimes ativos e reexportado pelos respectivos `orbit-architecture.ts`, que preservam os adaptadores próprios.
