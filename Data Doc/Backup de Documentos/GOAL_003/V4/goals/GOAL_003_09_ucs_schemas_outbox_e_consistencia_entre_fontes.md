# GOAL 003.09 — [Execução] UCS, schemas, outbox e consistência entre fontes

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: High | Standard.**  
**Justificativa:** Transações, outbox e compatibilidade de schemas implicam falhas distribuídas; Sol High concentra risco.  
**Dependências fortes:** G04, G05, G06, G07, G08.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/contratos.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.3 Astra / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Entregar envelope universal, schema registry, validação/compactação e outbox idempotente. Testar interrupção SQL/Git e dois consumidores, inclusive fixtures de integração se produto ainda não tiver contexto.

### Skills locais
- skills/orbita-contracts/SKILL.md
- skills/orbita-context/SKILL.md

## Implementação e requisitos
## 11. Idempotent Execution, Artifact Registry e consistência entre fontes

PostgreSQL e Git não participam de uma única transação distribuída. Projetar persistência confiável em vez de assumir gravação simultânea:
- **Artifact Registry:** catálogo dos artefatos, tipo, identidade, hash, tamanho, escopo, origem, localização, validade e referência ao estado Git.
- **Outbox Pattern:** registrar o evento pendente com a alteração operacional na mesma transação PostgreSQL; workers idempotentes projetam para Git/OKE/índice/atlas/portal; registrar recibo após sucesso, retries limitados e falhas recuperáveis. Reutilizar mecanismo existente, não inventar outro barramento obrigatório.
- **State Reconciliation:** comparar estado operacional, eventos, artefatos, commits e índices; recuperar falhas parciais, duplicações e objetos ausentes. Utilizar PCE/DSR e automações, sem apagar fonte válida automaticamente.
- Identidade de idempotência, sequência de eventos, controle de concorrência otimista das revisões e precondições garantem que replay não duplique Card, versão, tag ou efeito externo. Para operação externa ambígua, consultar estado/reconciliar antes de repetir; se não comprovável, solicitar intervenção.
- Registrar estados pendente, gravado, indexado, falhou e reconciliado; evidenciar atrasos. Git é fonte canônica do conhecimento aprovado/versionado; PostgreSQL é fonte operacional. Índices e vistas derivados devem ser reconstruíveis.
- Testar falha do Git após transação de banco, falha do índice, concorrência, duplicação, interrupção entre etapas, retomada e recuperação.

## 13. UCS — Universal Context Schema (esquema universal de contexto)

Estabelecer um contrato canônico compartilhado pelo Órbita, Workspace, Forge e todos os produtos que optem por contexto. Não inventar um formato de recepção diferente por subprojeto, fornecedor, agente ou modelo. Aproveitar os contratos do Goal 001; migrar formatos legados por adapters versionados.

### 13.1. Context Contract, Schema Registry e representações

O Context Contract especifica entradas, saídas, autoridade, permissões, referências, esquema e política de orçamento entre consumidores e produtores. Todo tipo registrado deve ter schema formal, versão, validador local, exemplos pequenos, migração compatível, limites de tamanho e teste de contrato. Separar:
- Envelope comum: identificador, tipo, versão do schema, identidade/escopo do projeto/repositório/ambiente, origem, versão da entidade, estado de aprovação, referências de autoridade, temporalidade, hash, dependências, política de visibilidade, payload.
- Payload tipado: Card, execução, evento de conversa, ferramenta, resultado, diff, teste, regra, decisão, contrato, componente, modelo, perfil, evidência, memória elegível, artefato, projeção de domínio etc.
- Extensões de domínio registradas e namespaced apenas quando necessárias; elas continuam utilizando envelope, referências, validação, contratos de consulta e compactação universais.
- Manifesto de contexto: seleção efetivamente entregue, hashes, referências, versões, dependências, motivo da inclusão, política, orçamento, origem de recuperação, composição e contabilização.

A persistência histórica deve ser completa para o conteúdo permitido; a entrega para um destino deve ser compacta, seletiva e determinística. Não eliminar informações da fonte canônica sob o pretexto de economizar tokens. Separar valor estruturado, referências a blobs grandes, conteúdo textual e metadados de indexação. Não duplicar o mesmo diff, prompt ou resposta em múltiplos objetos.

### 13.2. Compactação e uso por camada

Implementar perfis de contexto para cada consumidor, reaproveitando interfaces existentes. O consumidor recebe somente sua projeção necessária e pode resolver referências autorizadas sob demanda.

| Consumidor | Conteúdo mínimo a recuperar | Resultado |
|---|---|---|
| PCR — Project Context Registry | IDs, escopo, versão, origem e relações | Referências canônicas resolvidas |
| CE — Context Engine | Estado do contexto em execução, referências, regras e versões | Contexto gerenciado e atualizado conforme a execução |
| CC — Context Compiler | Escopo, instrução, referências validadas, prioridade e orçamento | Contexto compilado e manifesto |
| Versioned RAG — Retrieval-Augmented Generation | Consulta, escopo, versão, índices e autorização | Fragmentos relevantes, citações e confiança |
| Grafo de dependências e análise de impacto | IDs, arestas tipadas e mudanças | Subgrafo afetado |
| PCE — Project Consistency Engine / DSR — Desired State Reconciler | Diffs, contratos, dependências, regras e evidências | Ações de conciliação e testes afetados |
| ARP — Agent Resolution Pipeline | Requisitos de capacidade e agentes elegíveis | Agente/ordem de agentes |
| MPR — Model & Provider Router | Perfil da tarefa, orçamento, capacidades e disponibilidade | Decisão de modelo/fornecedor/esforço |
| OKE — Orbita Knowledge Engine | Eventos válidos, artefatos e proveniência | Conhecimento estruturado e versionado |

Os nomes históricos e expansões de siglas devem ser reconciliados com o glossário comprovado do repositório; não redefinir uma camada já aprovada apenas por uma denominação funcional deste documento.

Regras de economia:
- IDs/referências estáveis, deduplicação por hash no escopo correto, ordenação canônica, remoção de campos redundantes somente na visão de entrega, paginação e recuperação incremental.
- Preferir regras estruturadas, resultados de automação, trechos pontuais, diffs semânticos verificáveis e referências exatas a transcrições longas.
- Contabilizar tokens efetivos quando o provedor os reportar; caso contrário, registrar estimativa e método. Medir redução frente a uma entrada equivalente que preserve as informações obrigatórias.
- Proibir a remoção de instruções obrigatórias, evidências essenciais, requisitos de segurança e critérios de aceite. Se orçamento insuficiente, dividir o trabalho em checkpoints ou bloquear com motivo; não truncar silenciosamente.
- Ferramentas e camadas interpretam JSON por código e schemas, não por prompts para descobrir o significado da estrutura. IA pode interpretar conteúdo de domínio, não substituir validação e resolução rotineiras.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T15 | Interromper gravação entre PostgreSQL, Git e índice e reexecutar evento | Outbox/reconciliação recupera sem duplicar versões, efeitos ou tags; painel indica pendente/reconciliado |
| T18 | Consumir UCS por dois produtos e diferentes camadas | Mesmo contrato/envelope e adapters; payload/extensões compatíveis, projeções compactas por destino e validação local |

**Roteiro visual/operacional:** Mostrar status pendente/reconciliado e versão do schema em superfícies existentes ou mínimas; demonstrar recovery sem duplicatas.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G09_RELATORIO.md e G09_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G09
```
O script valida o checkpoint declarado, gera `G09_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G10 — GPT-6.2 Sol (gpt-6.2-sol) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: High | Standard.**
