# GOAL 003.04 — [Execução] Identidade global e numeração dos Cards

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Concorrência, migração de identidade e não reutilização de sequencial exigem raciocínio e testes, não apenas geração de campos.  
**Dependências fortes:** G01, G02, G03.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/engenharia.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar identidade estável e contador PostgreSQL concorrente, visibilidade e recuperação, sem usar JSON como autoridade alocadora. Preservar IDs de legado.

### Skills locais
- skills/orbita-contracts/SKILL.md

## Implementação e requisitos
## 7. Global Identity — identidade global

Separar identidade permanente de referência de localização e versão. Todo projeto, repositório registrado, Card, versão, execução, agente, componente e release necessita identificação estável no escopo correto.

- IDs técnicos imutáveis (preferencialmente reutilizar UUIDs existentes) são a chave de integridade. Não renumerar entidades existentes indiscriminadamente.
- Identificadores amigáveis sequenciais, persistidos, visíveis e pesquisáveis (ex.: PRJ-0008, CARD-09909, V003).
- O Workspace é a autoridade do sequencial oficial de Cards de desenvolvimento. Utilizar sequência/transação PostgreSQL, constraints de unicidade e proteção de alocação/importação. Nunca utilizar um JSON global como contador concorrente.
- Não reiniciar contador em nova release, branch, restore ou mudança de projeto; lidar com lacunas e importações sem reutilizar números oficiais. Em restauração, conciliar o maior valor conhecido e reservas oficiais antes de alocar novos números. DEV/HOMOLOG utilizam namespace/identidades de teste isolados.
- Produtos operacionais independentes mantêm suas identidades de domínio e escopos, sem depender da sequência global do Workspace.
- Projeto/repositório possui identidade independente de URL, nome, pasta ou organização. Relacionar projeto, repo, caminho no monorepo, branch, commits completos, tags e releases; exibir hash abreviado somente na UI.
- Um Card pode não possuir commit ou relacionar-se a múltiplos commits/execuções. O hash nunca é a identidade do Card. A reconstrução histórica usa o repositório, commit, manifest e referências persistidas.
- Exibir ID do projeto, número do Card, versão, execução, repositório, branch, commit de origem e resultante(s), tag e release quando aplicáveis no quadro, detalhe, console, pesquisa, timeline, OPA, OKP e OAM. Permitir copiar identificadores e navegar pelas referências.

O JSON de índice global, se útil, é uma projeção determinística de consulta/recuperação (não a fonte alocadora). Documentar como reconstruí-lo a partir das fontes autorizadas.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T11 | Criar Cards concorrentes e consultar/restaurar backup do contador | UUID estável, numeração legível sem colisão nem reutilização indevida; UI exibe Card/projeto, commit quando existir |

**Roteiro visual/operacional:** Criar Cards concorrentes em DEV e consultar IDs de Card/projeto na lista, detalhe e console; testar restore em banco descartável.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G04_RELATORIO.md e G04_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G04
```
O script valida o checkpoint declarado, gera `G04_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G05 — GPT-6 Luna (gpt-6-luna) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: Medium | Standard.**
