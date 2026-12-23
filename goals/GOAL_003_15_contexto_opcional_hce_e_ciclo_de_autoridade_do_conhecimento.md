# GOAL 003.15 — [Execução] Contexto opcional, HCE e ciclo de autoridade do conhecimento

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Autoridade, retrocompatibilidade e impacto de contexto requerem integração entre fontes e validação de dependências.  
**Dependências fortes:** G06, G09, G13, P02.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/contratos.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Habilitação tardia de contexto seletivo, recuperação histórica, invalidação, dependências e regras de autoridade, sem obrigar RAG/IA em produtos. Implementar e verificar adapters.

### Skills locais
- skills/orbita-context/SKILL.md
- skills/orbita-reverse-engineering/SKILL.md

## Ajuste V4 e reuso da retomada
P02/P03: manter limites UTF-8, escopo e schema MCP; não duplicar context.describe/knowledge.search. P03 real pendente não impede fixtures, mas não declarar assistido operacional.

## Implementação e requisitos
## 12. Optional Context Architecture — contextualização opcional por capacidade

Não impor infraestrutura de IA ou arquivos JSON de contexto a aplicações que não necessitem deles. Separar três categorias:
1. Código, configuração não secreta e contratos técnicos: versionados em Git normalmente, para qualquer produto.
2. Dados transacionais, operacionais, pessoais e históricos de negócio: PostgreSQL por padrão; o produto decide se necessita de histórico no banco, independentemente da IA.
3. Conhecimento explicitamente elegível para contextualização de IA e evidências de engenharia: projeções JSON padronizadas, versionadas e recuperáveis, com fonte, autorização e escopo.

O histórico de engenharia de um projeto gerenciado pelo Workspace permanece versionável nos Cards/execuções, mesmo que a aplicação produzida não use IA em runtime. Isso não autoriza copiar os dados internos do produto para Git.

O Core e o Cards Base devem funcionar sem OKE, ACM, RAG, embeddings ou Cards JSON. Quando um produto ativa uma capacidade de contexto (mesmo que não use o Cards), habilitar apenas os produtores e contratos necessários. Não usar a existência de uma conexão de IA como autorização global para exportação de dados.

Implementar:
- Context Capability Registry: declara quais entidades/eventos são candidatos a contexto, finalidade, escopo, regras de seleção, autoridade, versão de schema e política de retenção.
- Context Projection: extrai apenas campos aprovados, transformações determinísticas, referências e proveniência. Proibir dumps indiscriminados do PostgreSQL e exportação automática de segredos ou dados privados.
- Ativação posterior: selecionar entidades e intervalo histórico, simular projeção (dry-run), validar schema e permissões, executar backfill incremental idempotente, manter origem no banco e acompanhar progresso. Dados não selecionados não mudam de persistência.
- Desativação: interromper projeções e consumo da capacidade, revogar acesso, processar retenção e invalidação conforme política. Não destruir histórico de negócio.
- Registrar explicitamente: quem é autoridade sobre cada campo, quem pode propor mudanças e qual operação atualiza a fonte. JSON projetado não vira uma segunda fonte de verdade transacional.
- Em um ambiente com IA parcialmente habilitada, cada plugin poderá consumir o contexto padronizado sem obrigar outros plugins a aderirem.

## 14. HCE — Historical Context Engine (motor de contexto histórico e Historical Reconstruction)

Permitir reconstituir o conhecimento, Cards, decisões e configuração de uma execução conforme a versão em que ela ocorreu. Compor as capacidades existentes de versionamento, PCR, CE, CC, CVM (Card Version Manager), recuperação versionada, grafo de dependências, PCE/DSR e OKE em vez de criar um segundo pipeline.

- Consulta por projeto/repositório, Card, execução, commit, tag, release e intervalo temporal.
- Contexto atual e contexto histórico são modalidades explícitas. Um replay histórico não deve usar regras atuais inadvertidamente; regras de acesso e segurança vigentes nunca podem ser contornadas por versão antiga.
- Cada execução registra referências exatas ao estado do conhecimento, versão de schemas e regras, capacidade/agente/modelo/política, sequência de eventos, diff e validação usada.
- A dependência entre Cards, regras, componentes, testes, documentos, entidades de domínio e versões forma grafo tipado, com direção, justificativa e escopo. Detectar ciclos, versões incompatíveis e relações ausentes.
- Ao modificar um Card, calcular deterministicamente o conjunto afetado, atualizar projeções, marcar contextos/artefatos desatualizados e disparar tarefas seletivas para conciliação. Não reescrever todos os Cards, nem considerar automaticamente que todo dependente mudou.
- Relações que exigem interpretação semântica podem ser propostas pela IA com evidência; aprovação e propagação devem usar regras determinísticas.
- Restaurar um Card à versão anterior cria nova revisão, ligada à origem histórica e ao estado atual, com diff, checagem de dependências e novo commit quando devido. Não apagar versões posteriores nem dar reset no repositório inteiro para restaurar um único Card.
- Separar restauração de um Card, recuperação de contexto e rollback de código/release. Nenhuma delas implica automaticamente as demais.
- Oferecer na UI histórico, comparação, impacto, prévia da restauração e contexto associado a cada revisão.

## 15. Knowledge Provenance, Authority, Invalidation e Lifecycle

Fechar o ciclo de confiabilidade do conhecimento:
- **Knowledge Provenance:** cada fato/regra contém referência verificável à origem (arquivo, trecho, contrato, versão de Card, teste, decisão, registro autorizado), commit/revisão, data e transformação realizada.
- **Context Authority:** distinguir regra formal aprovada, estado observado no código, contrato publicado, resultado de teste, decisão proposta, memória e inferência. Em conflito, identificar fontes, políticas de precedência e escalar quando não houver regra segura; não eleger automaticamente a informação mais recente.
- **Context Invalidation:** ao alterar fonte ou dependência, marcar as derivações afetadas e invalidar cache, índice e contexto dependente. Atualizar somente o necessário, com fila de reconciliação.
- **Knowledge Lifecycle:** descoberta → proposta → validação → aprovação/publicação → uso → revisão/invalidação → substituição/arquivamento. Estados e transições explícitos; nunca mascarar proposta de IA como contrato aprovado.
- **Decision Registry / ADR (Architecture Decision Record):** registrar decisões, alternativas, motivo, impacto, aprovação, evidência e histórico. Reutilizar registros existentes.
- **KR — Knowledge Reconciliation:** conciliação e atualização do conhecimento, resolvendo divergências entre fontes, diffs, estado e evidências; responsável por encaminhar atualizações válidas ao OKE. O inventário estruturado de fatos, regras, contratos e decisões é o registro de conhecimento do OKE, não outra camada usando a mesma sigla KR.
- **Memory Governance:** distinguir memória de sessão, memória operacional do agente e conhecimento institucional versionado. Conversa não equivale a verdade validada; aprendizado não pode alterar regras aprovadas sem o fluxo correto.

Versioned RAG, GraphRAG (recuperação baseada no grafo de relações), recuperação lexical, busca estrutural e embeddings (quando realmente úteis) acessam índices derivados do mesmo conhecimento autorizado. Versões, escopos e permissões são filtros antes da recuperação. Índices reconstruíveis não são autoridade. Não depender de fornecedor de embeddings para leitura de JSON, lookup por ID, diff, validação ou navegação básica.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T02 | Levantar ambiente/produto com IA e contextualização desligadas | PostgreSQL e features operacionais funcionam; ausência de projeção Git/JSON de dados de negócio; UI não exige IA |
| T13 | Alterar Card que afeta outros Cards e restaurar revisão antiga | Grafo de impacto, revisão nova e contexto histórico, sem apagar versões; tela mostra diferenças e dependências |
| T17 | Habilitar contexto mais tarde em produto que armazenava tudo em banco | Projeção seletiva/backfill idempotente e fonte preservada; nenhum dump total; status visual da capacidade |
| T19 | Alterar fonte, regra, dependência ou versão de schema | Invalidação seletiva, PCE detecta conflito e HCE recupera versões corretas; reuso de contexto vigente e autorização respeitada |

**Roteiro visual/operacional:** Alternar capacidade contextual em produto descartável; consultar versão antiga e nova, prévia de restauração e impacto.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G15_RELATORIO.md e G15_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G15
```
O script valida o checkpoint declarado, gera `G15_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G16 — GPT-6.2 Sol (gpt-6.2-sol) / Medium / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: Medium | Standard.**
