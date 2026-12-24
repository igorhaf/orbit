# GOAL 001.P16 — [Execução] Consolidar e decidir o encerramento

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**  
**Justificativa:** Consolidar matriz e relatório sem repetir auditoria.  
**Dependências fortes:** nenhuma.  
**Dependências de revisão:** P15.  
**Perfil ativo:** agents/automacao.md — sem spawn.  
**Escalonamento somente sob aprovação:** GPT-6.2 Sol / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 V3. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P16. Não solicitar leitura integral do GOAL 001.

Skills:
- .agents/skills/orbita-retomada/SKILL.md
- .agents/skills/orbita-evidence/SKILL.md
- .agents/skills/orbita-docs/SKILL.md

## Implementação / verificação
Consolide os resultados em Data Doc/GOAL_002_RELATORIO_CONSOLIDACAO_ARQUITETURAL.md, ORBITA_KNOWLEDGE_BASE.md, COVERAGE_REPORT.md, PROGRESS.md e GOAL_001_COVERAGE_MATRIX.json. Preserve histórico, atualize o roteiro de homologação e vincule evidências, testes, limitações e Git. Recalcule a cobertura e confira cada critério do §56. Encerre somente com prova dos requisitos aplicáveis. Se houver pendências, deixe o status parcial e liste apenas o que falta com o respectivo bloco. Entregue a síntese do §57 em até 15 linhas.

Pode revisar resultados parciais/bloqueados e descendentes impedidos por dependência, desde que identificados; não transformar revisão em PASS. Consolidar os 67 itens pela matriz real, não pela contagem histórica. A conclusão desta trilha não substitui GOAL 003.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem push, descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R23 | Consolidar matriz e diffs das evidências GOAL 001 §§53–57 | Docs, Git, roteiro de homologação e critérios de §56 rastreados, sem perda de histórico. |
| R24 | Decidir encerramento com síntese de até 15 linhas | GOAL 001 encerra só por prova aplicável; pendências mantêm parcial com IDs e condição de retomada. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P16, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_MODULAR_V3/P16_RELATORIO.md` e `P16_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **G01 — GPT-6 Luna / High / Standard**; arquivo `goals/GOAL_003_01_baseline_inventario_e_ferramentas_de_checkpoint.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6 Luna | Esforço: High | Standard.**
