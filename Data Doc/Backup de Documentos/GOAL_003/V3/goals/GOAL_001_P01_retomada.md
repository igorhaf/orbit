# GOAL 001.P01 — [Execução] Conciliar o registro pendente

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**  
**Justificativa:** Conciliar KR por CLI e testes delimitados.  
**Dependências fortes:** nenhuma.  
**Dependências de revisão:** nenhuma.  
**Perfil ativo:** agents/automacao.md — sem spawn.  
**Escalonamento somente sob aprovação:** GPT-6.2 Sol / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 V3. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P01. Não solicitar leitura integral do GOAL 001.

Skills:
- .agents/skills/orbita-retomada/SKILL.md
- .agents/skills/orbita-baseline/SKILL.md
- .agents/skills/orbita-evidence/SKILL.md
- .agents/skills/orbita-docs/SKILL.md

## Implementação / verificação
Rode node tools/orbit/cli.mjs knowledge review-plan --all --limit 100. Na pausa, shared/integrated-run-result estava desatualizado por integrated-evidence.mjs e seu teste em tools/orbit/architecture/. Revise o diff e o recibo GOAL_001_ASSISTED_REVIEW_EVIDENCE.json. Rode node --test tools/orbit/architecture/integrated-evidence.test.mjs. Concilie a revisão pelo fluxo KR oficial, preservando o histórico. Repita o plano e informe atuais, obsoletos e indisponíveis. Aceite quando o registro apontar para as fontes verificadas. Não aprove outros grupos sem revisão.

Conferir se a revisão já foi conciliada depois do anexo; se sim, provar atualidade e não repetir. Confirmar baseline real antes de tocar registros.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem push, descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R01 | Conferir review-plan e recibo integrated-run-result | Registro KR aponta para fontes verificadas; estados atuais/obsoletos/indisponíveis separados. |
| R02 | Rodar teste integrated-evidence e conciliar revisão específica | Histórico preservado; nenhum grupo não revisado aprovado. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P01, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_MODULAR_V3/P01_RELATORIO.md` e `P01_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **P02 — GPT-6.1 Terra / High / Standard**; arquivo `goals/GOAL_001_P02_retomada.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6 Luna | Esforço: High | Standard.**
