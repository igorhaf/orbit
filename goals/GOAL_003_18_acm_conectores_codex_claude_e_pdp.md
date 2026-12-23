# GOAL 003.18 — [Execução] ACM, conectores Codex/Claude e PDP

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: High | Standard.**  
**Justificativa:** Conexões reais, credenciais, erros e APIs heterogêneas elevam a criticidade; Sol High com autenticação limitada.  
**Dependências fortes:** G11, G16, G17.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/seguranca.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.3 Astra / Medium. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / High. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Implementar abstração e adapters oficiais, vault, saúde, limites, sessão e permissões; somente autenticação/uso real se autorizado. Testar provider-only e fixtures de falhas; não inventar suporte de API.

### Skills locais
- skills/orbita-routing/SKILL.md
- skills/orbita-security/SKILL.md

## Ajuste V4 e reuso da retomada
P03/P13: evidência assistida e transporte administrativo; não copiar sessões/credenciais reais ou logar segredos.

## Implementação e requisitos
## 17. ACM — AI Connectivity Manager (gerenciador de conexões de IA)

ACM é a fronteira de conectividade, autenticação, disponibilidade e adaptação de provedores, supervisionada por CONTROL. Não é o roteador que escolhe modelos, não executa regras de negócio e não substitui o plugin IA. O plugin IA consome contratos neutros; o Core não se torna dependente obrigatório dele.

### 17.1. Conexões e segurança

- UI do CONTROL PROD permite cadastrar, conectar, verificar, reconectar, revogar e observar conexões autorizadas. Autenticação por fluxo oficial (OAuth/device flow, API key ou mecanismo do CLI/SDK efetivamente suportado), sem copiar cookies de navegador, extrair credenciais de sessões de terceiros ou presumir conversão de assinatura em API.
- A credencial/sessão fica sob responsabilidade do ACM e armazenamento seguro apropriado. Implementar Credential Store/Vault Adapter: isolamento de contas, ambientes, escopos e permissões, rotação, redação de logs e segredos fora de Git, JSON de Card, RAG e telemetria.
- Conexão tem identificador, fornecedor, tipo de autenticação e faturamento, escopo, capacidades autorizadas, estado, saúde, limites observados, timestamps, origem e política de uso. Não expor segredos no contrato público.
- Codex CLI/App Server, Claude Code, OpenAI API e Anthropic API: adapters por interface oficial e versão instalada. Suportar provedores locais/novos através do contrato comum, quando configurados. API por uso e assinatura/CLI são modalidades distintas e não intercambiáveis por padrão.
- Se existir cliente legítimo já autenticado localmente, utilizar somente seu fluxo suportado; não transportar/copiar token secreto para sessões paralelas. Conexões múltiplas autorizadas não significam contornar limites de uso.
- Harmonizar start, stream, cancel, retry seguro, checkpoints suportados, metadados de modelo/esforço, tools, uso, rate limits e erros. Expor capacidades ausentes como não suportadas, não inventar paridade.
- Implementar timeouts, health checks, classificação de falhas, circuit breaker, reconexão e telemetria. Não gerar chamadas de inferência onerosas como heartbeat.
- CONTROL DEV/HOMOLOG não administra conexões reais; validar UI e adapters em modo simulado/isolado. A execução homologada de um teste real, quando expressamente permitida, usa credencial isolada e política própria, não os privilégios do CONTROL PROD.
- Não transferir dados de um produto para outro fornecedor ou conta sem política de acesso e finalidade. Falha do ACM não interrompe operações que são determinísticas, UI básica, engenharia local disponível ou armazenamento.

### 17.2. PDP — Provider Capability Profile (perfil de capacidades do fornecedor)

Registro vivo de capacidades por conexão, versão de integração e modelo: acesso, modalidades, input/output, janela de contexto, ferramentas, streaming, cache, esforço suportado, formatos, restrições, quotas, política de dados, health, latência e suporte a cancelamento/checkpoint. Campos possuem origem, momento da observação, validade e confiança. Não tratar capacidades anunciadas publicamente como acessíveis na conta local.

Separar indisponível, desconhecido, não suportado, não autorizado, limite atingido e operacional. A interface de IA deve ser agnóstica, mas não fingir que todos os fornecedores são idênticos.

## Como testar (obrigatório antes de encerrar a etapa)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T22 | Testar ACM com conexão real autorizada e adapters locais | Autenticação oficial, saúde, erros, cancelamento e metadados suportados; testes com fixture claramente classificados |
| T28 | Proibir fornecedor/conta paga ou transferência de dados | Fallback não contorna política; bloqueio claro, nenhum gasto ou vazamento indevido |

**Roteiro visual/operacional:** BIOS PROD apenas como modelo de autoridade (teste isolado); ver status de conexões, credenciais não exibidas, indisponibilidade e redacção.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V4/G18_RELATORIO.md e G18_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal G18
```
O script valida o checkpoint declarado, gera `G18_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é G19 — GPT-6 Luna (gpt-6-luna) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: High | Standard.**
