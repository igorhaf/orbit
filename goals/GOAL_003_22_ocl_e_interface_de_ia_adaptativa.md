# GOAL 003.22 — [Execução] OCL e interface de IA adaptativa

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Aprendizado adaptativo e UI precisam de integração de políticas; Sol Medium, sem inferência para scoring.  
**Dependências fortes:** G20, G21.  
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/engenharia.md — instruções do executor, sem spawn.  
**Escalonamento somente com bloqueio comprovado:** GPT-6.2 Sol / High. Salvar checkpoint, parar e pedir aprovação; ao retomar, permanecer neste mesmo Goal.  
**Referência econômica:** 11,25 créditos por unidade hipotética do roadmap, não projeção real.

## Entrada e objetivo
Confirmar seleção do modelo/esforço efetivos antes de editar; se divergentes, PARAR e solicitar GPT-6.2 Sol / Medium. Ler AGENTS.md do pacote e somente perfil e skills pertinentes. Validar checkpoint/dependências e baseline com os mecanismos existentes. Não executar outro Goal.

Fechar aprendizado determinístico, atualização controlada de política, seleção intra/interfornecedor, cold start e interface; sem treinamento externo ou exploração paga silenciosa.

### Skills locais
- .agents/skills/orbita-routing/SKILL.md
- .agents/skills/orbita-evidence/SKILL.md

## Implementação e requisitos
## 21. OCL — Orbita Continuous Learning (ciclo contínuo de aprendizado)

Fechar o aprendizado sem depender de treinamento de modelos externos ou de raciocínio não determinístico permanente:

1. Observar objetivo e requisitos do Card.
2. Resolver deterministicamente o que for possível.
3. Recuperar conhecimento e contexto versionado.
4. Resolver agente/capacidades e candidatos de inferência.
5. Selecionar com política, disponibilidade, preço e orçamento vigentes.
6. Executar com checkpoints e registro de uso.
7. Verificar resultado com testes, conciliação e critérios independentes.
8. Atribuir custo, esforço, erros, retrabalho, duração e qualidade aos recursos usados.
9. Atualizar EPR e estatísticas por coortes, mantendo evidência histórica.
10. Atualizar parâmetros adaptativos autorizados, conhecimento e contexto invalidado.
11. Reutilizar próximas decisões e medir se houve melhoria.
12. Reverter política alterada quando evidência mostrar regressão; preservar histórico.

Executar atualização estatística, scoring, normalização, comparação e recomendações rotineiras por código local. Não chamar IA para analisar cada log, reclassificar rotineiramente dados estruturados ou escolher um modelo em toda requisição. Reaproveitar a inferência já necessária para extrair classificação semântica apenas quando não puder ser obtida deterministicamente.

Permitir aprendizagem intrafornecedor e multifornecedor. Mudança de disponibilidade altera candidatos de hoje, não apaga evidência passada. Não exigir comparação onerosa entre fornecedores para cada tarefa. Novos modelos passam por avaliação controlada dentro de orçamento e autorização, usando testes históricos adequados, benchmarks locais e evidência operacional gradativa. Estratégias mais sofisticadas (ex.: bandit contextual) somente quando dados, benefício e governança justificarem, sem exploração paga silenciosa.

Toda atualização de política fica auditável e versionada. Aprendizado pode recomendar ou ajustar parâmetros dentro de limites autorizados; não pode reescrever automaticamente regras de segurança, criar permissões, alterar agente publicado sem governança ou promover releases. Não confundir aprendizado da orquestração com treinamento/fine-tuning dos modelos.

### 21.1. Interface obrigatória de IA adaptativa

No Workspace, oferecer configuração da política efetiva, seletor de 1 a 100, modos de fornecedor, limites, preferência, fallback e visualização:
- fornecedores acessíveis, estado e última verificação (gestão sensível de conexão no CONTROL);
- modelos/versões/esforço, origem e vigência das capacidades e preços, status de acesso e descontinuação;
- custos conhecidos/estimados/desconhecidos e quota em campos distintos;
- histórico de seleção, candidatos e motivo, comparação por coorte, cobertura e confiança dos dados;
- trajetória de gasto/qualidade e resultados por agente/projeto/Card;
- últimas mudanças de aprendizado e política, com versões e opção autorizada de retorno;
- estado da execução, consumo, escalonamentos e checkpoints.

A interface deve refletir as decisões reais, não gerar justificativa sintética a posteriori por outra chamada de IA.

## Como testar (obrigatório antes de retornar ao Principal)
Preparar ambiente/worktree DEV isolado e dados autorizados. Identificar os comandos de teste **reais** do repo (package scripts, Makefile, CLI, CI etc.); não inventar comandos nem fingir execução. Inspecionar status Git e baseline antes/depois. Rodar os testes afetados, positivos/negativos e integração pertinente; registrar comandos, saídas resumidas, links de evidência e estado real. Se integração depende de Goal posterior, provar contrato/fixture agora e registrar responsável específico, sem declarar validação operacional. Interromper em falha relevante; preservar trabalhos locais.

| ID | Cenário | Resultado esperado |
|---|---|---|
| T29 | Alimentar EPR com resultados comparáveis, falhas e dados escassos | Qualidade/custo vinculados a evidência, confiança e coortes; aprendizado muda parâmetros autorizados sem inferência extra |
| T30 | Variar preço, qualidade e disponibilidade após aprendizado | OCL usa observações atuais, preserva histórico e evolui escolha; opera com cada fornecedor isoladamente e cold start |

**Roteiro visual/operacional:** Mudar preço, qualidade e disponibilidade; comparar decisões, histórico e confiança, seletor e budget.

Fornecer no relatório caminho/menu/rota ou comando real, pré-condições, ação, resultado observado e evidência. Se a tela ainda não existir nesta etapa, demonstrar comportamento por CLI/API/teste e vincular ao Goal de UI responsável. Não aceitar mock estático como validação de feature.

## Entrega e checkpoint
Atualizar documentação anterior e complementar em Data Doc/, sem perda de histórico; registrar alteração, decisões, regras de negócio, impactos, testes, resultados, pendências/limitações e referências Git. Salvar Data Doc/GOAL_003_MODULAR_V3/G22_RELATORIO.md e G22_CHECKPOINT.json na mesma pasta, com schema do roadmap; informar arquivos criados/alterados. Registrar branch filha/candidato quando houver mudança e autorização (antes de existir GRG/release, apenas candidato local; não inventar release). Não promover PROD sem aprovação. Testar comportamento e preservar continuidade das entregas. Se já implementado e validado, registrar reuso comprovável em vez de refazer.


## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **G23 — GPT-6.2 Sol / Medium / Standard**; arquivo `goals/GOAL_003_23_oke_e_kr_conhecimento_vivo_e_versionado.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6.2 Sol | Esforço: Medium | Standard.**
