# GOAL 001.P15 — [Execução] Revalidar arquitetura e produtos

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**
**Justificativa:** Executar verificadores locais e revalidar evidências dos fluxos; escalar divergência semântica.
**Dependências fortes:** nenhuma.
**Dependências de revisão:** P01, P02, P03, P04, P05, P06, P07, P08, P09, P10, P11, P12, P13, P14.
**Perfil ativo:** agents/automacao.md — sem spawn.
**Escalonamento somente sob aprovação:** GPT-6.2 Sol / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 consolidado. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P15. Não solicitar leitura integral do GOAL 001.

Skills:
- skills/orbita-retomada/SKILL.md
- skills/orbita-baseline/SKILL.md
- skills/orbita-observability/SKILL.md
- skills/orbita-evidence/SKILL.md
- skills/orbita-docs/SKILL.md

## Retomada consolidada

Reavaliar por delta a identidade e o fingerprint do catálogo funcional dev, os grupos KR obsoletos e a cobertura de telemetria. Incluir a prova assistida do P03, a conciliação de R10 e os recibos oficiais de R11. Vincular cada pendência à fonte e ao responsável.

Reaproveitar o resultado parcial em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P15_CHECKPOINT.json`. Verificar os hashes das entradas atuais e trabalhar primeiro nas pendências.

- Catálogo funcional `dev` falha identidade/fingerprint; 3 regras stale e 15 registros KR stale em 10 grupos. OAM tem fontes disponíveis, mas nenhuma amostra na janela. Condição de retomada registrada: Reconciliar o catálogo `dev` pela fonte autoritativa, revisar os 10 grupos KR stale e obter telemetria operacional observável ou comprovação autorizada; repetir os checks focais.

Consultar os recibos históricos em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/`. Aplicar esse prefixo também às referências internas da pasta antiga.

## Implementação / verificação
Rode shared check, catalog --functional --verify, knowledge review-plan --all --limit 100 e observability verify --hours 1 --actor-bootstrap via node tools/orbit/cli.mjs. Execute node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings e node tools/orbit/architecture/generate-diagrams.mjs --check-projection. Verifique o DSR vigente, Core, Forge, Workspace, Rumo e Gastro. Mapeie os oito diagramas originais aos fluxos atuais e confira console, mapa, dashboard e contexto por testes funcionais. Revalide as 22 etapas sem misturar execuções. Registre divergências, corrija regressões e atualize a cobertura real de §§1, 32, 42 e 52.

Pode revisar resultados parciais/bloqueados e descendentes impedidos por dependência, desde que identificados; não transformar revisão em PASS. Consolidar os 67 itens pela matriz real, não pela contagem histórica. A conclusão desta trilha não substitui GOAL 003.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R21 | Executar checks CLI, DSR e oito diagramas originais | Consistência Core/Forge/Workspace/Rumo/Gastro, catálogo, KR e projeções, mapeamento para diagramas atuais e testes funcionais. |
| R22 | Revalidar 22 passos integrados e cobertura GOAL 001 §§1,32,42,52 | Evidências da mesma execução, ramo determinístico e assistido separados; regressões/lacunas explícitas. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P15, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_CONSOLIDADO/P15_RELATORIO.md` e `P15_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências.

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint consolidado, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal P15
```

Conferir o relatório, o checkpoint e o roteiro gerado. Aplicar o fechamento Git autorizado no Principal. Comunicar o resultado, a checagem principal, pendências e a próxima configuração indicada no despacho. Parar para retomada manual pelo operador.
