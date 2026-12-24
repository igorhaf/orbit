# GOAL 001.P10 — [Execução] Completar a retenção de telemetria

**Modelo de execução: GPT-6.1 Terra (gpt-6.1-terra) | Esforço: Medium | Standard.**  
**Justificativa:** Políticas e testes de retenção local delimitados; escalonar se exigir migração complexa.  
**Dependências fortes:** P09.  
**Dependências de revisão:** nenhuma.  
**Perfil ativo:** agents/engenharia.md — sem spawn.  
**Escalonamento somente sob aprovação:** GPT-6.2 Sol / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 V3. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P10. Não solicitar leitura integral do GOAL 001.

Skills:
- .agents/skills/orbita-retomada/SKILL.md
- .agents/skills/orbita-observability/SKILL.md
- .agents/skills/orbita-evidence/SKILL.md
- .agents/skills/orbita-security/SKILL.md

## Implementação / verificação
Parta de GOAL_001_LOSS_RETENTION_EVIDENCE.json e GOAL_001_RETENTION_BATCH_EVIDENCE.json. Inventarie fontes fora das sete tabelas e do diário SQLite já tratados. Defina ou reutilize políticas de retenção e agregação para cada fonte aplicável. Teste lotes limitados, expiração, deduplicação, preservação de evidências e isolamento em banco temporário. Use apenas simulação nos ambientes existentes. Aceite com cobertura por fonte e exceções justificadas.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem push, descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R15 | Inventariar fontes de retenção além das sete tabelas e diário SQLite | Política por fonte, agregação e exceções justificadas. |
| R16 | Simular expiração, deduplicação e lotes em banco temporário | Evidência preservada; limites e isolamento comprovados; sem apagar dados reais. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P10, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_MODULAR_V3/P10_RELATORIO.md` e `P10_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **P11 — GPT-6.2 Sol / Medium / Standard**; arquivo `goals/GOAL_001_P11_retomada.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6.1 Terra | Esforço: Medium | Standard.**
