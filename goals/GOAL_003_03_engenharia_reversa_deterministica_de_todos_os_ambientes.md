# GOAL 003.03 — [Execução] Engenharia reversa determinística de todos os ambientes

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**
**Justificativa:** Inventário, descoberta de símbolos, normalização e comparação são trabalho delimitado por scripts. Luna High, escalando somente a divergência semântica necessária.
**Dependências fortes:** G01, G02.
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/inventario.md — instruções do executor, sem spawn.
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.
**Referência econômica:** 0,625 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6 Luna / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Executar inventário incremental e entregar dados/recibos reusáveis, sem migração destrutiva.

### Skills locais
- skills/orbita-baseline/SKILL.md
- skills/orbita-reverse-engineering/SKILL.md

## Reuso de evidências
P04–P07 e P15: aproveitar os mapeamentos e provas do Diff Analyzer, contratos e oito diagramas originais; lacunas ainda abertas devem ficar como desconhecidas.

## Retomada consolidada

Reusar G03_EVIDENCE.json e os deltas do inventário. N02 e N03 possuem provas anteriores. Em N01 preencher a relação entre ambientes, registros, evidências de deployment, mounts e fontes de CONTROL e ACM. Para cada observação ausente indicar responsável, fonte, revisão, horário e condição para nova coleta. Usar os limites de N01 na classificação de desconhecidos. Manter bloqueada qualquer ação concreta que dependa de autoridade ou identidade física incerta.

Reaproveitar o resultado parcial em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/G03_CHECKPOINT.json`. Verificar os hashes das entradas atuais e trabalhar primeiro nas pendências.

- Registro operacional e recibos de deployment de CONTROL, ACM e mounts homolog/prod não estão disponíveis no checkout. Condição de retomada registrada: Conectar fontes OAM/registro autorizadas e recibos de release/deploy, então executar a leitura incremental.

Consultar os recibos históricos em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/`. Aplicar esse prefixo também às referências internas da pasta antiga.

## Implementação e requisitos
## A5 — Engenharia reversa, limpeza e conciliação de conhecimento

Reaproveitar todos os inventários, evidências, JSONs, OKE, documentação, manifests, registries, scripts e resultados determinísticos já produzidos. Não repetir leitura do GOAL 001 nem análise geral por IA. Criar/reutilizar uma rotina incremental local para reconstruir, normalizar e conciliar o estado efetivamente observável de todos os ambientes registrados (Core, Forge, Workspace, CONTROL, ACM, Orbit UI, plugins, Rumo, Gastro e novos produtos), DEV/HOMOLOG/PROD, inclusive repositórios externos. Ler PROD somente de modo autorizado; não iniciar todos os runtimes, copiar bancos, credenciais ou dados privados.

- Classificar fatos: código observado, contrato, release/artefato implantado, dados operacionais autorizados, evidência, plano/desejado e desconhecido; registrar origem, versão, escopo, hash, timezone e confiança.
- Usar Git, AST/parsers/índices, schemas, manifests, checks de dependências, diff e fixtures. Reusar evidências por entradas/commit/versão da ferramenta; invalidar só recorte alterado.
- Consolidar PSR/Architecture Registry/OKE/KR e documentação com mapeamento de módulos reais, divergências, duplicatas, referências órfãs, dependências e responsabilidades. Não criar um segundo registry; fornecer adapters para estruturas futuras conforme necessário.
- Limpeza significa conciliar aliases, projeções, documentação, artefatos obsoletos e redundâncias comprovadas; preservar fontes, histórico, backup e trabalhos locais. Gerar dry-run, lista precisa de alterações propostas e justificativa, aplicar apenas passos seguros autorizados e testar. Não eliminar código por ausência de referência estática sem evidência de consumidores.
- Quando a recuperação exigir interpretação, gerar pequena fila de exceções com links a evidências. Não consumir tokens para classificar campos estruturados.
Entregar comando incremental executável, inventário comparável legível por máquina, diferença entre ambientes e estado pós-conciliação. Usar o resultado em todos os Goals restantes; não introduzir agente dedicado para relatório que script produza.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| N01 | Inventariar todos os ambientes registrados | Relações código/contrato/estado observado, origem/escopo/hash; ausente é desconhecido. |
| N02 | Reexecutar inventário sem mudança e após delta | Resultado determinístico, reuso cache e atualização só do recorte; zero inferência em operação rotineira. |
| N03 | Simular divergência de registros e artefato órfão | Plano dry-run e conciliação segura, sem excluir histórico/dados ou tocar PROD. |

**Roteiro visual/operacional:** Na gestão de ambientes existente, comparar commits desejados/observados/implantados. Se pontos novos ainda não tiverem UI, usar saída JSON verificável e ligar a OPA/OAM a serem completados depois.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_CONSOLIDADO/G03_RELATORIO.md e G03_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências.

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint consolidado, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal G03
```

Conferir o relatório, o checkpoint e o roteiro gerado. Aplicar o fechamento Git autorizado no Principal. Comunicar o resultado, a checagem principal, pendências e a próxima configuração indicada no despacho. Parar para retomada manual pelo operador.
