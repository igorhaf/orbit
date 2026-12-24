# GOAL 001.P15 — [Execução] Revalidar arquitetura e produtos

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**  
**Justificativa:** Executar verificadores locais e revalidar evidências dos fluxos; escalar divergência semântica.  
**Dependências fortes:** nenhuma.  
**Dependências de revisão:** P01, P02, P03, P04, P05, P06, P07, P08, P09, P10, P11, P12, P13, P14.  
**Perfil ativo:** agents/automacao.md — sem spawn.  
**Escalonamento somente sob aprovação:** GPT-6.2 Sol / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 V3. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P15. Não solicitar leitura integral do GOAL 001.

Skills:
- .agents/skills/orbita-retomada/SKILL.md
- .agents/skills/orbita-baseline/SKILL.md
- .agents/skills/orbita-observability/SKILL.md
- .agents/skills/orbita-evidence/SKILL.md
- .agents/skills/orbita-docs/SKILL.md

## Implementação / verificação
Rode shared check, catalog --functional --verify, knowledge review-plan --all --limit 100 e observability verify --hours 1 --actor-bootstrap via node tools/orbit/cli.mjs. Execute node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings e node tools/orbit/architecture/generate-diagrams.mjs --check-projection. Verifique o DSR vigente, Core, Forge, Workspace, Rumo e Gastro. Mapeie os oito diagramas originais aos fluxos atuais e confira console, mapa, dashboard e contexto por testes funcionais. Revalide as 22 etapas sem misturar execuções. Registre divergências, corrija regressões e atualize a cobertura real de §§1, 32, 42 e 52.

Pode revisar resultados parciais/bloqueados e descendentes impedidos por dependência, desde que identificados; não transformar revisão em PASS. Consolidar os 67 itens pela matriz real, não pela contagem histórica. A conclusão desta trilha não substitui GOAL 003.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem push, descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R21 | Executar checks CLI, DSR e oito diagramas originais | Consistência Core/Forge/Workspace/Rumo/Gastro, catálogo, KR e projeções, mapeamento para diagramas atuais e testes funcionais. |
| R22 | Revalidar 22 passos integrados e cobertura GOAL 001 §§1,32,42,52 | Evidências da mesma execução, ramo determinístico e assistido separados; regressões/lacunas explícitas. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P15, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_MODULAR_V3/P15_RELATORIO.md` e `P15_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## PARADA OBRIGATÓRIA — retorno ao Principal

**PARAR. Não iniciar outro Goal.**
Retomar `GOAL_003_PRINCIPAL.md` em **GPT-6 Luna / High / Standard**, com checkpoint e relatório.
Próxima etapa de prioridade nominal: **P16 — GPT-6 Luna / High / Standard**; arquivo `goals/GOAL_001_P16_retomada.md`. O Principal calcula a próxima elegível considerando dependências e bloqueios; não despachar automaticamente. Se erro, manter o mesmo ID, registrar o bloqueio e solicitar aprovação antes do escalonamento.

**Modelo: GPT-6 Luna | Esforço: High | Standard.**
