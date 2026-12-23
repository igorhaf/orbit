# GOAL 003.12 — [Execução] GRG: promoção global determinística e incremental

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: High | Standard.**  
**Justificativa:** Conciliação global, isolamento e promoção precisam de rigor transversal; Sol High, todo o processamento recorrente deve ser local.  
**Dependências fortes:** G09, G10, G11, G07, G08, P07.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/infra.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.3 Astra / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar gate global obrigatório, manifest de candidato, cache/proveniência, invalidacão seletiva, zero IA em promoção comum, bloqueios e testes. Instrumentar eventos já agora; UI detalhada no G29.

### Skills locais
- skills/orbita-git-release/SKILL.md
- skills/orbita-evidence/SKILL.md
- skills/orbita-forge-boundary/SKILL.md

## Ajuste V4 e reuso da retomada
P04–P07: consumir a classificação e a revisão real; caso ambíguo ou sem prova relevante impede promoção. P13: não migrar credenciais reais.

## Implementação e requisitos
## 35. Conciliação global obrigatória e governança dos ambientes

### 35.1. Origem do desenvolvimento

Estabelecer DEV como origem obrigatória de toda evolução funcional e arquitetural do ecossistema Órbita.

PROD deverá conter exclusivamente versões estáveis, conciliadas, homologadas e aprovadas, originadas dos respectivos ambientes DEV.

Não desenvolver diretamente em PROD.

### 35.2. Escopo da conciliação

Antes de qualquer promoção, independentemente da dimensão da alteração, verificar obrigatoriamente a compatibilidade global entre:

- Core DEV;
- Forge DEV;
- Workspace DEV;
- CONTROL DEV;
- Rumo DEV;
- Gastro Oceânica DEV;
- ACM;
- Plugins e subplugins;
- Demais componentes e produtos registrados.

Incluir automaticamente novos componentes e produtos adicionados ao ecossistema, utilizando os registries e manifests existentes.

A conciliação global não implica modificar, reconstruir, reiniciar ou promover todos os elementos indiscriminadamente. Componentes não afetados poderão manter suas versões, desde que sua compatibilidade permaneça comprovada.

Utilizar uma composição candidata identificada por commits, tags, versões, dependências e manifests. Não incorporar trabalhos DEV em andamento que estejam fora do escopo da promoção.

### 35.3. Fluxo obrigatório de evolução e promoção

1. Desenvolver nos respectivos ambientes DEV.
2. Identificar diferenças e impactos.
3. Conciliar globalmente a composição candidata dos ambientes DEV.
4. Gerar o manifesto integrado de versões.
5. Validar a composição em HOMOLOG.
6. Aprovar pelo Integration Gate.
7. Promover os artefatos autorizados através do CONTROL PROD.
8. Verificar integridade e saúde em PROD.
9. Registrar a nova baseline global conciliada.
10. Sincronizar os ambientes DEV com a nova baseline, preservando trabalhos em andamento.

Nenhuma promoção poderá ignorar essas etapas.

Qualquer incompatibilidade não resolvida ou ausência de evidência obrigatória deverá bloquear a promoção.

### 35.4. Global Reconciliation Gate — GRG

Estabelecer o Global Reconciliation Gate como responsabilidade obrigatória do Integration Gate existente.

Integrar sua operação ao:

- BSM — Baseline Synchronization Manager;
- SEE — Self Evolution Engine;
- GVM — Git Version Manager;
- PSR — Project State Registry;
- PCE — Project Consistency Engine;
- DSR — Desired State Reconciler;
- DA — Diff Analyzer;
- IG — Integration Gate.

Não criar um novo serviço independente caso essa responsabilidade possa ser incorporada aos módulos existentes.

O GRG deverá verificar versões, contratos, dependências, schemas, compatibilidade, evidências, estado desejado e composição candidata antes de permitir qualquer promoção.

### 35.5. Produção como composição estável

PROD deverá receber os mesmos artefatos imutáveis de código aprovados em HOMOLOG.

Bancos de dados, credenciais, configurações, portas, processos e estados operacionais deverão permanecer independentes por ambiente.

CONTROL PROD permanece como autoridade operacional de promoção, supervisão e recuperação. CONTROL DEV e HOMOLOG não possuem autoridade administrativa sobre PROD.

---

## 36. Conciliação determinística, incremental e econômica

### 36.1. Princípio fundamental

Conciliação global não significa processamento global indiscriminado.

Toda verificação de compatibilidade deverá ser prioritariamente determinística, incremental, orientada a diferenças e baseada em evidências reutilizáveis.

Uma promoção comum deverá ocorrer sem qualquer chamada adicional de IA quando as ferramentas determinísticas forem suficientes.

### 36.2. Análise incremental de impacto

Utilizar os mecanismos existentes para:

1. Identificar alterações através de diffs e hashes.
2. Consultar o estado registrado dos componentes.
3. Resolver dependências diretas e transitivas.
4. Identificar contratos e capacidades afetados.
5. Invalidar somente evidências cuja validade tenha sido comprometida.
6. Reutilizar evidências válidas dos componentes não afetados.
7. Executar exclusivamente as validações necessárias, respeitando as políticas obrigatórias de regressão.

Mesmo quando apenas uma funcionalidade de um subproduto for alterada, a compatibilidade global deverá ser verificada, sem repetir análises, builds, testes ou inferências desnecessárias.

### 36.3. Cache determinístico de compatibilidade

Reutilizar ou implementar mecanismos de cache de evidências, considerando:

- Commit e versão dos componentes.
- Hash dos contratos.
- Versões das dependências.
- Configurações relevantes.
- Versões dos schemas.
- Política de validação.
- Testes executados e respectivos resultados.
- Proveniência e validade das evidências.

Uma evidência somente poderá ser reutilizada quando suas condições de validade permanecerem satisfeitas.

Alterações em dependências, contratos, políticas, configurações ou critérios de aceite deverão invalidar seletivamente as evidências correspondentes.

### 36.4. Inferência excepcional

Não utilizar IA para atividades que possam ser resolvidas deterministicamente, incluindo:

- Comparação de versões.
- Verificação de hashes.
- Resolução de dependências.
- Validação de schemas e contratos.
- Identificação de componentes afetados.
- Seleção de testes.
- Geração de manifests.
- Verificação de gates.
- Promoção e sincronização de ambientes.
- Atualização de registros e diagramas estruturados.

Acionar IA somente diante de incompatibilidades semânticas ou decisões arquiteturais que não possam ser resolvidas pelos mecanismos existentes, respeitando a política de orçamento e escalonamento seletivo.

Uma promoção rotineira sem conflitos deverá possuir custo adicional de inferência igual a zero.

### 36.5. Monitoramento arquitetural

Integrar ao OPA e OAM a representação visual do ciclo de conciliação, apresentando:

- Composição DEV, HOMOLOG e PROD.
- Commits, tags e versões dos componentes.
- Dependências e impactos identificados.
- Componentes revalidados.
- Componentes com evidências reutilizadas.
- Incompatibilidades detectadas.
- Estado do Global Reconciliation Gate.
- Promoções autorizadas ou bloqueadas.
- Última baseline global conciliada.
- Consumo efetivamente observado de tokens.
- Operações resolvidas deterministicamente.
- Inferências evitadas, quando mensuráveis.

O monitoramento deverá ser alimentado por eventos e dados reais, sem exigir processamento por IA para sua atualização.

### 36.6. Critérios adicionais de aceite

Implementar testes automatizados que comprovem:

1. Conciliação global obrigatória após uma alteração isolada em um subproduto.
2. Promoção sem chamadas adicionais de IA em cenário determinístico.
3. Reutilização de evidências dos componentes não afetados.
4. Invalidação seletiva de evidências após alteração de contrato.
5. Identificação de impactos transitivos entre componentes.
6. Bloqueio de promoção diante de incompatibilidade.
7. Preservação de trabalhos DEV concorrentes.
8. Correspondência exata entre artefato homologado e promovido.
9. Sincronização segura com a nova baseline global.
10. Atualização automática e visual do estado da conciliação.

Reaproveitar os recursos determinísticos já implementados, evitando duplicação de mecanismos, testes e responsabilidades.

### 36.7. Documentação e sincronização

Atualizar a documentação existente e gerar documentação complementar em Data Doc/, incluindo:

- Regras de conciliação global.
- Contratos e responsabilidades do GRG.
- Estratégias de processamento incremental e cache.
- Critérios de invalidação de evidências.
- Diagramas atualizados.
- Scripts e testes determinísticos.
- Resultados, impactos, decisões e limitações.
- Referências Git.

Incorporar essas informações aos relatórios técnico e executivo do GOAL 004, sem gerar um relatório redundante.

Informar os arquivos criados e atualizados para posterior sincronização com o ChatGPT.

Preservar a continuidade do desenvolvimento, a estabilidade operacional e todas as funcionalidades existentes.

A regra canônica final será:

**Conciliação global, processamento incremental, reutilização de evidências e inferência excepcional.**

Integrar a verificação de valor/fitness Forge/Core e a análise de inventário incremental já entregues. A promoção também será usada pelas releases de Feature Goals; não habilitar produção antes de existir gate e autorização.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T05 | Simular/validar promoção DEV → HOMOLOG → PROD isolado com mudança em componentes compartilhados | Gate exige composição compatível, promoção do artefato validado; versões reais e evidências na UI |
| T39 | Alterar apenas funcionalidade de um subproduto | GRG verifica composição global, sem alterar componentes não afetados. |
| T40 | Executar promoção rotineira sem conflito | Gate, validação local, manifesto e promoção simulada ocorrem com zero chamadas adicionais de inferência; comprovar contador/eventos. |
| T41 | Manter dependências, entradas e evidências válidas | Reutilização verificável, sem rebuild/reteste desnecessário. |
| T42 | Alterar contrato, schema ou política | Invalidar seletivamente provas pertinentes; repetir validações obrigatórias. |
| T43 | Alterar dependência compartilhada | Impacto transitivo detectado por grafo. |
| T44 | Introduzir incompatibilidade ou evidência ausente | Promoção bloqueada com motivo e precondição. |
| T45 | DEV concorrente com mudanças locais | Não sobrescrever; candidato usa versão identificada e escopo aprovado. |
| T46 | Modificar artefato após homologar | Promoção rejeitada; somente hash homologado passa. |
| T47 | Concluir promoção simulada e sincronizar DEV | Nova baseline registrada, alinhamento seguro sem perder trabalho. |
| T48 | Acompanhar GRG no OAM/OPA | Versões e revalidado/reusado, estado e consumo real visíveis; atraso/desconhecido explícitos. |

**Roteiro visual/operacional:** Simular mudança de apenas um produto e promoção; mostrar componentes reaproveitados/revalidados, nenhum token de inferência adicional, estado do gate e release.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G12_RELATORIO.md e G12_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G12
```
O script valida o checkpoint declarado, gera `G12_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G13 — GPT-6.2 Sol (gpt-6.2-sol) / Medium / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: High | Standard.**
