# GOAL 001.P04 — [Execução] Resolver módulos no Diff Analyzer

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Resolução de módulos TypeScript e fronteiras de leitura requer engenharia de compilador.  
**Dependências fortes:** P01.  
**Dependências de revisão:** nenhuma.  
**Perfil ativo:** agents/engenharia.md — sem spawn.  
**Escalonamento somente sob aprovação:** GPT-6.2 Sol / High.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 V3. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P04. Não solicitar leitura integral do GOAL 001.

Skills:
- .agents/skills/orbita-retomada/SKILL.md
- .agents/skills/orbita-contracts/SKILL.md
- .agents/skills/orbita-reverse-engineering/SKILL.md
- .agents/skills/orbita-evidence/SKILL.md

## Implementação / verificação
Revise tools/orbit/diff-module-targets.mjs e diff-analysis.mjs com GOAL_001_DIFF_MODULE_TARGET_EVIDENCE.json. Cubra resolução de pacotes, exports, aliases, configuração TypeScript, escapes e caminhos ambíguos. Compare com a resolução efetiva em fixtures isoladas. Não execute módulos analisados nem atravesse limites de leitura. Aceite com alvo e proveniência para casos inequívocos e motivo explícito de revisão para casos inseguros.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem push, descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R06 | Resolver pacote, exports, aliases e configuração TS em fixtures | Alvo e proveniência coincidem com resolução efetiva, sem execução de módulos. |
| R07 | Testar caminhos ambíguos e escapes | Revisão explícita; respeita limites de leitura; sem promoção automática. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P04, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_MODULAR_V3/P04_RELATORIO.md` e `P04_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **P05 — GPT-6.2 Sol / High / Standard**; arquivo `goals/GOAL_001_P05_retomada.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6.2 Sol | Esforço: Medium | Standard.**
