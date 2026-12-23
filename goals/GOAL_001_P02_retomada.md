# GOAL 001.P02 — [Execução] Diagnosticar a consulta lexical MCP

**Modelo de execução: GPT-6.1 Terra (gpt-6.1-terra) | Esforço: High | Standard.**  
**Justificativa:** Correção focada do contrato MCP e limites; subir para Sol se atravessar adapters.  
**Dependências fortes:** P01.  
**Dependências de revisão:** nenhuma.  
**Perfil ativo:** agents/contratos.md — sem spawn.  
**Escalonamento somente sob aprovação:** GPT-6.2 Sol / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 V3. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P02. Não solicitar leitura integral do GOAL 001.

Skills:
- .agents/skills/orbita-retomada/SKILL.md
- .agents/skills/orbita-context/SKILL.md
- .agents/skills/orbita-contracts/SKILL.md
- .agents/skills/orbita-security/SKILL.md
- .agents/skills/orbita-evidence/SKILL.md

## Implementação / verificação
Investigue Invalid knowledge query do run d87240dd-31ca-46c8-90bc-41cd89180ee8 em packages/orbit-core/src/execution/context-bridge-mcp.ts e context-bridge-knowledge.spec.ts. Compare o esquema anunciado com query, limite em bytes UTF-8 e maxResults do binding. Teste acentos, vazio, limite omitido e fronteiras. Corrija divergências comprovadas e torne os motivos distinguíveis sem registrar a consulta. Preserve limites, escopo e autorização. Aceite com casos válidos e inválidos cobertos. Se faltarem argumentos históricos, registre a causa original como indeterminada.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem push, descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R03 | Testar knowledge.search com acentos, UTF-8, vazio, limite omitido e fronteiras | Esquema/binding concordam; causas distinguíveis, sem log da consulta. |
| R04 | Testar escopo, autorização e limites de MCP; histórico ausente | Rejeições corretas e razão histórica indeterminada quando não demonstrável. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P02, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_MODULAR_V3/P02_RELATORIO.md` e `P02_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **P03 — GPT-6 Luna / High / Standard**; arquivo `goals/GOAL_001_P03_retomada.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6.1 Terra | Esforço: High | Standard.**
