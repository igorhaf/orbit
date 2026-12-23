# GOAL 001.P11 — [Execução] Validar falhas e recuperação

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: Medium | Standard.**  
**Justificativa:** Falhas combinadas e recuperação idempotente exigem prova de concorrência.  
**Dependências fortes:** P10.  
**Dependências de revisão:** nenhuma.  
**Perfil ativo:** agents/engenharia.md — sem spawn.  
**Escalonamento somente sob aprovação:** GPT-6.2 Sol / High.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 V3. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P11. Não solicitar leitura integral do GOAL 001.

Skills:
- .agents/skills/orbita-retomada/SKILL.md
- .agents/skills/orbita-observability/SKILL.md
- .agents/skills/orbita-security/SKILL.md
- .agents/skills/orbita-evidence/SKILL.md

## Implementação / verificação
Simule em fixtures falha do banco, falha do diário, indisponibilidade simultânea, sobrecarga e retomada. Nunca interrompa serviços reais. Verifique limites de memória, sinalização de perdas, repetição idempotente e ausência de dados sensíveis. Corrija lacunas. Aceite quando eventos recuperáveis forem reproduzidos uma vez e perdas irrecuperáveis ou desconhecidas estiverem explícitas, sem prometer durabilidade inexistente.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem push, descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R17 | Simular falhas do banco/diário, ambas, sobrecarga e retomada | Recuperáveis reproduzidos uma vez; memória limitada, perda desconhecida explícita, sem segredos. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P11, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_MODULAR_V3/P11_RELATORIO.md` e `P11_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **P12 — GPT-6 Luna / High / Standard**; arquivo `goals/GOAL_001_P12_retomada.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6.2 Sol | Esforço: Medium | Standard.**
