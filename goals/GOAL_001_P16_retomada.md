# GOAL 001.P16 — [Execução] Consolidar e decidir o encerramento

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**
**Justificativa:** Consolidar matriz e relatório sem repetir auditoria.
**Dependências fortes:** nenhuma.
**Dependências de revisão:** P15.
**Perfil ativo:** agents/automacao.md — sem spawn.
**Escalonamento somente sob aprovação:** GPT-6.2 Sol / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 consolidado. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P16. Não solicitar leitura integral do GOAL 001.

Skills:
- skills/orbita-retomada/SKILL.md
- skills/orbita-evidence/SKILL.md
- skills/orbita-docs/SKILL.md

## Retomada consolidada

Conferir os requisitos ainda parciais de §§1, 32 e 42 no recorte atual e reavaliar §§56 e 57 após P15. Preservar entregas comprovadas. Revisar os vínculos de fontes e as pendências externas antes de decidir o fechamento.

Reaproveitar o resultado parcial em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P16_CHECKPOINT.json`. Verificar os hashes das entradas atuais e trabalhar primeiro nas pendências.

- A cobertura atual conserva requisitos essenciais parciais: missão integrada (§1), efeitos semânticos/dinâmicos do Diff Analyzer (§32) e telemetria operacional transversal (§42). Condição de retomada registrada: Resolver e provar os critérios aplicáveis de §§1, 32 e 42 por seus Goals/evidências autorizados; recalcular cobertura e só então decidir §56/§57.

- P15 também encontrou catálogo funcional dev divergente, 15 registros KR stale e OAM sem eventos durante a janela de observação. Condição de retomada registrada: Reconciliar catálogo e 10 grupos KR pela fonte de autoridade e obter evento operacional OAM observável ou prova autorizada; manter o estado parcial até lá.

Consultar os recibos históricos em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/`. Aplicar esse prefixo também às referências internas da pasta antiga.

## Implementação / verificação
Consolide os resultados em Data Doc/GOAL_002_RELATORIO_CONSOLIDACAO_ARQUITETURAL.md, ORBITA_KNOWLEDGE_BASE.md, COVERAGE_REPORT.md, PROGRESS.md e GOAL_001_COVERAGE_MATRIX.json. Preserve histórico, atualize o roteiro de homologação e vincule evidências, testes, limitações e Git. Recalcule a cobertura e confira cada critério do §56. Encerre somente com prova dos requisitos aplicáveis. Se houver pendências, deixe o status parcial e liste apenas o que falta com o respectivo bloco. Entregue a síntese do §57 em até 15 linhas.

Pode revisar resultados parciais/bloqueados e descendentes impedidos por dependência, desde que identificados; não transformar revisão em PASS. Consolidar os 67 itens pela matriz real, não pela contagem histórica. A conclusão desta trilha não substitui GOAL 003.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R23 | Consolidar matriz e diffs das evidências GOAL 001 §§53–57 | Docs, Git, roteiro de homologação e critérios de §56 rastreados, sem perda de histórico. |
| R24 | Decidir encerramento com síntese de até 15 linhas | GOAL 001 encerra só por prova aplicável; pendências mantêm parcial com IDs e condição de retomada. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P16, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_CONSOLIDADO/P16_RELATORIO.md` e `P16_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências.

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint consolidado, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal P16
```

Conferir o relatório, o checkpoint e o roteiro gerado. Aplicar o fechamento Git autorizado no Principal. Comunicar o resultado, a checagem principal, pendências e a próxima configuração indicada no despacho. Parar para retomada manual pelo operador.
