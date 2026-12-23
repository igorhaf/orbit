# GOAL 003.32 — [Execução] WCX: BAA, TSA, QAA e autoria assistida

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Agentes de autoria precisam de integração ARP/MPR, versionamento e segurança; Sol Medium.  
**Dependências fortes:** G17, G20, G23, G30, G31, G26, G24.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/engenharia.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Mapear/criar 3 papéis estáticos, capacidades e ações por campo com prévia, aceite/rejeite, proveniência, roteamento e orçamento; edição manual zero IA. Vincular ao fluxo técnico sem duplicação. Integrar BAA/TSA/QAA com a biblioteca/admin e seletores manual/auto, incluindo designer para refinamento de interface; sem agente duplicado.

### Skills locais
- skills/orbita-agents/SKILL.md
- skills/orbita-ux/SKILL.md
- skills/orbita-context/SKILL.md

## Implementação e requisitos
## 37.5–37.8. WCX — agentes de autoria, refinamento e economia

Mapear papéis para agentes existentes quando houver equivalência; senão cadastrar definições estáticas sob contratos do ARP, separadas de modelo/fornecedor e das instâncias operacionais. Ler os três perfis em agents/ (BAA, TSA, QAA).
- BAA — Business Analyst Agent: converte texto livre em demanda, problema, objetivo, comportamento, regras, critérios verificáveis, títulos; identifica ambiguidades/lacunas e pede esclarecimentos. Não inventa requisitos/decisões técnicas.
- TSA — Technical Specification Agent: interpreta negócio aprovado, consulta contexto e arquitetura, identifica dependências/contratos/impacto, propõe especificação/plano/riscos/testes/evidências. Não altera silenciosamente requisito.
- QAA — Quality Assurance Agent: avalia testabilidade, sugere cenários positivos/negativos/regressão, inconsistências e prontidão; regras/scripts primeiro, sem inferir sucesso.

Ações individuais/contextuais por campo ou conjunto relacionado: estruturar texto livre, refinar descrição, gerar critérios, especificação, sugerir testes, identificar lacunas, revisar consistência, resumir. Retornar propostas estruturadas com diff/preview; usuário aceita, rejeita ou edita. Registrar autoria, proveniência e versão somente para alterações aceitas; não substituir conteúdo humano/aprovado silenciosamente. Verificar concorrência e versão-base antes de aplicar sugestões. Atribuição de agentes e política via ARP/MPR, memória/contexto via OKE, PCR, CE, CC, CP; schemas e validação determinísticos. Sugerir agentes existentes; não conceder privilégios novos. Modelo/agente independentes. Usar templates, recuperação seletiva e processamento de delta; não reprocessar Card todo por campo nem gerar IA ao listar/abrir/editar/salvar/mover. Budget/escala seletiva e acionamento intencional.

### 37.9–37.10. Aceite e documentação WCX
Executar critérios U01–U14 distribuídos nos G30–G33, com testes e evidências visuais de navegador. Atualizar Data Doc/ com modelo funcional, dicionário de campos, reorganização/migração, perspectivas, fluxos de profissionais, agentes/capacidades, contratos, economia, testes, resultados/impactos/limitações/referências Git. Incorporar ao GOAL 004. Preservar plugin Cards Base e escopo Workspace.

Expor também acionamento intencional do Designer (DSA) para sugerir organização e usabilidade do Card/Goal no escopo autorizado, a partir de componentes e problemas comprovados; fluxo de prévia e aceite, sem alterar requisito/aplicar redesign automaticamente. O DSA integra ARP/MPR e usa contexto mínimo. Não confundir papel com modelo ou subagente Codex.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| U02 | Refinar texto com BAA | Proposta verificável e ambiguidades explícitas. |
| U03 | Gerar critérios de aceite | Critérios testáveis, sem inventar requisito. |
| U04 | Gerar especificação com TSA | Referências técnicas, dependências, escopo e teste; preserva negócio. |
| U05 | Revisar com QAA | Cenários positivos, negativos e regressões; prontidão real. |
| U06 | Aceitar, rejeitar ou editar sugestão | Diff, autor, versão e confirmação; nenhuma sobrescrita silenciosa. |
| U07 | Editar, salvar, mover, abrir e listar Card | Sem chamadas adicionais de inferência. |
| U11 | Consultar históricos Cards JSON e versão | Diff, evidências e contexto corretos. |
| U12 | Executar demanda refinada no Forge | ARP/MPR, execução e validação integradas. |
| U14 | Usuário sem permissão tenta acessar/alterar outra demanda | Isolamento e autorizações respeitados. |
| N22 | Usar designer e autores no Workspace | Papéis distintos do modelo, sugestões com prévia/aceite e limites; UI acessível, histórico. |

**Roteiro visual/operacional:** Refinar demanda livre, sugerir negócio/técnico/testes, aceitar e rejeitar, comparar versões e executar com Forge; medir zero IA nas edições comuns.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G32_RELATORIO.md e G32_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G32
```
O script valida o checkpoint declarado, gera `G32_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G33 — GPT-6 Luna (gpt-6-luna) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: Medium | Standard.**
