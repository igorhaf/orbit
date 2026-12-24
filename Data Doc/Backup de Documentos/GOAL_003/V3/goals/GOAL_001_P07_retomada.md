# GOAL 001.P07 — [Execução] Integrar o resultado do Diff Analyzer

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: High | Standard.**  
**Justificativa:** Integração transversal de impact e gates críticos.  
**Dependências fortes:** P06.  
**Dependências de revisão:** nenhuma.  
**Perfil ativo:** agents/engenharia.md — sem spawn.  
**Escalonamento somente sob aprovação:** GPT-6.3 Astra / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 V3. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P07. Não solicitar leitura integral do GOAL 001.

Skills:
- .agents/skills/orbita-retomada/SKILL.md
- .agents/skills/orbita-contracts/SKILL.md
- .agents/skills/orbita-git-release/SKILL.md
- .agents/skills/orbita-forge-boundary/SKILL.md
- .agents/skills/orbita-evidence/SKILL.md

## Implementação / verificação
Rastreie a saída real de impact até PCE, DSR, Validation Engine, OKE e Integration Gate. Corrija lacunas de consumo. Teste um caso seguro e outro ambíguo, incluindo seleção de testes, riscos, migrações e projeções. Demonstre que a decisão usa a mesma revisão de origem e que casos incertos impedem promoção indevida. Reavalie §32 com evidências e registre os limites restantes.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem push, descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R11 | Consumir impact nos cinco consumidores com casos seguro e ambíguo | PCE, DSR, Validation Engine, OKE e Integration Gate usam a mesma revisão; migrações/projeções/testes/riscos e gate corretos. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P07, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_MODULAR_V3/P07_RELATORIO.md` e `P07_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **P08 — GPT-6.2 Sol / Medium / Standard**; arquivo `goals/GOAL_001_P08_retomada.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6.2 Sol | Esforço: High | Standard.**
