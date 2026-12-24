# GOAL 003.35 — [Execução] Consolidação final, relatórios GOAL 004 e handoff

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**
**Justificativa:** Exportar relatório, consolidar estados e verificar artefatos por script é tarefa delimitada; Luna High.
**Dependências fortes:** nenhuma.
**Dependências de revisão:** G34.
**Perfil ativo:** agents/automacao.md — instruções do executor, sem spawn.
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.
**Referência econômica:** 0,625 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6 Luna / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Consolidar ledger e evidências, executar checks finais determinísticos após eventuais correções do G34, compor os dois relatórios oficiais e documentação afetada sem repetir logs. Fechar estados honestos, sem promoção real compulsória. Consolidar também as evidências N01–N22, Goal → branch → release, biblioteca/admin, conciliação por engenharia reversa e Forge/Core.

### Skills locais
- skills/orbita-evidence/SKILL.md
- skills/orbita-docs/SKILL.md

## Reuso de evidências
Reconciliar GOAL 002 (relatório de consolidação GOAL 001) sem substituir histórico; GOAL 004 desta entrega tem escopo consolidado e deve usar nome não colidente com GOAL 004 anterior de Cards. Gerar relatório mesmo se parcial; somente declarar conclusão se P01–P16, G01–G34 e critérios de cobertura aplicáveis estiverem validados e atuais.

## Retomada consolidada

Reconciliar as entregas de todos os IDs com o inventário consolidado, registrar limitações de reconstrução, fontes indisponíveis e testes por executar. Preservar os relatórios GOAL 004 anteriores e gerar os relatórios técnico e executivo com sufixo CONSOLIDADO.

Reaproveitar o resultado parcial em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/G35_CHECKPOINT.json`. Verificar os hashes das entradas atuais e trabalhar primeiro nas pendências.

- G33 e G34 continuam parciais, várias etapas P/G estão incompletas e não há prova integral de jornada, regressão ou promoção. Condição de retomada registrada: Completar as etapas implementáveis restantes, obter fontes/autorizações operacionais e registrar testes integrais atuais.

Consultar os recibos históricos em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/`. Aplicar esse prefixo também às referências internas da pasta antiga.

## Implementação e requisitos
## 33. Documentação obrigatória e retorno do GOAL 004

Atualizar **Data Doc/** e demais fontes canônicas existentes sem perda de histórico. Antes de finalizar, registrar todas as mudanças de código/configuração, decisões arquiteturais, regras de negócio, impactos, testes, resultados, pendências, limitações e referências Git. Atualizar ORBITA_KNOWLEDGE_BASE.md, PROGRESS.md, COVERAGE_REPORT.md e outros documentos efetivamente existentes/afetados sem reescrever seus históricos ou gerar duplicatas com nomes aleatórios. Usar referências e índices para relatórios longos existentes.

Produzir dois artefatos Markdown complementares:

### 33.1. Relatório técnico integral

Arquivo: Data Doc/GOAL_004_CONSOLIDADO_RELATORIO_TECNICO.md

Conteúdo suficiente para manutenção e reprodução:
1. Baseline inicial e final por repositório/componente/ambiente, branches, commit, tag/release, worktrees e estado local.
2. Delta real em relação ao Goal 001: o que foi reaproveitado intacto, integrado, corrigido, refatorado, criado ou permaneceu bloqueado; referência à evidência anterior, sem copiá-la integralmente.
3. Hierarquia e diagramas arquiteturais atualizados, mapas I/O e fluxos das 15 visões; links às fontes estruturadas e às telas reais.
4. Dicionário completo dos componentes canônicos afetados e novos, incluindo nomes expandidos e aliases, finalidade, composição, responsabilidades, entradas, saídas, dependências, autoridade da persistência, localização real, interface, versão, estado e evidência.
5. Contratos/schemas, exemplos mínimos de JSON, política de armazenamento e contexto opcional; compatibilidade e migração.
6. Decisões de Git, identidade, tags/commits, repositórios, baseline, CONTROL, ACM, promoção e rollback; justificativas.
7. Agentes, políticas de seleção, catálogo de modelos/capacidades/preços/quota e origem/validade; algoritmo do roteador e aprendizagem, métricas e limitações.
8. Resultado de testes por ID T01–T38 e demais regressões; comandos, ambientes, resultado, evidências e falhas. Distinguir testes reais, mocks, análise estática e não executados.
9. Manual de validação visual: rota/menu, ambiente apropriado, pré-condições, ações, resultado esperado, resultado efetivo e evidência para cada grupo de features; screenshots/teste automatizado de navegador quando disponível e seguro.
10. Scripts locais desenvolvidos/reusados, função, comando, parâmetros, saídas, dry-run, recovery e integração CI. Registrar redução de tokens/tempo somente se houver medição ou estimativa identificada; incluir como aferir.
11. Segurança, retenção, isolamento, autorizações, limitações, dívida técnica e riscos restantes.
12. Lista de arquivos criados/alterados agrupados por módulo, commits, tags, status de publicação, migrations e rollback.
13. Inventário final de requisitos e evidências, fontes e relatórios complementares (usar enlaces locais, não transcrever logs ou catálogos gigantes).

Gerar um registro estruturado de requisitos e evidências (JSON no diretório canônico apropriado), permitir regeneração do índice e dos relatórios com scripts determinísticos. Não inserir segredos, conteúdo protegido ou dados pessoais.

### 33.2. Relatório executivo de sincronização para ChatGPT

Arquivo: Data Doc/GOAL_004_CONSOLIDADO_RESUMO_EXECUTIVO.md

Este será o arquivo preferencial para compartilhar no ChatGPT. Deve ser autocontido, compacto mas detalhado o suficiente para decidir as próximas ações, idealmente entre 1.500 e 2.500 palavras e sem catálogos de símbolos/logs. Incluir obrigatoriamente:
- baseline e estado final real;
- resumo da entrega e principais decisões;
- tabela de módulos/requisitos, status anterior/final, evidência e commit/tag;
- descrição dos fluxos/integrações novas e responsabilidades efetivamente conectadas;
- características visualmente testáveis e caminho de verificação;
- resultados agrupados de testes, regressões, falhas e validações externas pendentes;
- métricas de custo/tokens/qualidade apenas quando conhecidas, com tipo de medição;
- riscos, lacunas reais, impedimentos e próximos passos precisos somente quando necessários;
- arquivo técnico integral, documentos atualizados e artefatos que devem ser enviados ao ChatGPT, com caminho, versão e motivo.

Estados aceitos: validado; implementado e não validado operacionalmente; parcial; bloqueado externamente; não iniciado; legado/inativo; não aplicável com justificativa. Não considerar documentação ou cenário simulado como implementação completa em produção. A meta é resolver todas as pendências implementáveis neste Goal; não mascarar limitações para fechar a matriz.

### 33.3. Resposta final do executor

No terminal/chat, entregar resumo de até 15 linhas com:
- conclusão real e principais pendências/bloqueios;
- status dos testes e regressões;
- commits/tags/repositórios modificados (referência ao inventário quando extenso);
- arquivos Markdown criados/atualizados e caminho do relatório executivo para compartilhar com ChatGPT;
- instrução curta de como abrir as telas e comprovar visualmente o resultado.

Não despejar o relatório técnico no chat. Não utilizar tokens de saída para reconstruir documentação que os scripts já geraram.

## 34. Definição de pronto do programa
O Goal estará efetivamente concluído quando as responsabilidades aplicáveis estiverem implementadas, interligadas e verificadas, as funcionalidades anteriores preservadas, os ambientes candidatos isolados utilizáveis, os fluxos determinísticos disponíveis, as telas refletindo dados reais, a matriz de aceite registrada e a documentação sincronizada. Conexões externas e promoções que dependam de autorização ou credenciais ausentes devem permanecer explicitamente bloqueadas, com preparação validada e passos restantes verificáveis, não como falsas conclusões.
Fechar somente após validação dos requisitos aplicáveis e documentação consolidada. A execução única foi substituída por programa modular; não mascarar bloqueios.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T01 | Executar features estáveis de Core, Forge, Workspace, plugins e produtos antes/depois | Sem regressão nas rotas, contratos, ações e regras afetadas; resultados comparáveis no relatório |
| T36 | Executar fluxo integrado do Card à construção, conhecimento, validação, release candidata e próxima baseline | Cada fase gera evidência, diff, versão, histórico e reflexo no atlas/portal/OAM; próxima demanda reutiliza conhecimento |
| T37 | Executar build, typecheck, lint, unitários, integração, e2e e migrations necessárias em ambientes descartáveis | Resultados reais e regressões corrigidas ou bloqueio objetivo; compatibilidade de dados testada |
| T38 | Reproduzir artefatos/diagramas/relatório via script sem chamadas de IA | Saídas consistentes em mesma entrada/versão; mudanças incrementais e evidência de redução de retrabalho/tokens quando mensurável |

**Roteiro visual/operacional:** Expor manual visual com rotas, pré-condições e resultados reais; verificar links, versões, diagramas e lista de arquivos gerados.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Critérios de retomada (R)
Ver a matriz; registrar cada ID listado no manifesto, sem repetir evidência atual. Se dependência bloqueada, relatório parcial com critério e causa.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_CONSOLIDADO/G35_RELATORIO.md e G35_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências.

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint consolidado, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal G35
```

Conferir o relatório, o checkpoint e o roteiro gerado. Aplicar o fechamento Git autorizado no Principal. Comunicar o resultado, a checagem principal, pendências e a próxima configuração indicada no despacho. Parar para retomada manual pelo operador.
