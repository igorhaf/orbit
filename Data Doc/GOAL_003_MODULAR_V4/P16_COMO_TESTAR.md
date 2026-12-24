# P16 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/P16_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Recalcular cobertura e conferir Definition of Done
- Modo: cli
- Local/comando/rota: Raiz; `node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings` e `Data Doc/GOAL_001_COVERAGE_MATRIX.json`
- Critérios: R23, R24
- Pré-condições:
  - Checkout main, ferramentas locais do repositório disponíveis.
  - Execução determinística somente leitura.

Passos:
1. Executar check-goal-coverage com live-bindings.
2. Conferir validade da matriz e contagens de seções, subrequisitos e passos integrados.
3. Conferir critérios 1,4,9,20,21,32,42,43,46,48,49,56,57 na matriz e na seção 54.12 do relatório.

**Esperado:** Cobertura recalculada; critérios e parciais explícitos sem promover evidência histórica.
**Observado:** Matriz válida; 62/67, 104/104, 22/22, cinco parciais §§1,32,42,56,57; goalComplete=false. Oito critérios da tabela estão validados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P16_EVIDENCE.json

## 2. Revisar consolidação e roteiro de homologação
- Modo: document
- Local/comando/rota: Data Doc/GOAL_002_RELATORIO_CONSOLIDACAO_ARQUITETURAL.md, aditivo P16; Data Doc/GOAL_003_MODULAR_V4/P16_RELATORIO.md
- Critérios: R23, R24
- Pré-condições:
  - Acesso read-only aos relatórios, matriz e recibos P15/P16.

Passos:
1. Conferir a síntese executiva de 24/12 e os §§53–57.
2. Verificar a tabela requisito a requisito de §56.
3. Seguir os quatro passos do roteiro homologação P16 sem chamar serviços externos.

**Esperado:** Histórico preservado; conclusão parcial sustentada; roteiro reproduzível e síntese com até 15 linhas.
**Observado:** Aditivo P16 e roteiro incorporados; §56 continua parcial, GOAL001 não encerrado; síntese com 8 linhas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P16_EVIDENCE.json

## 3. Inspeção visual/operacional do produto
- Modo: cli
- Local/comando/rota: Não executada em P16; apenas o comando de cobertura citado está autorizado para esta verificação.
- Critérios: R23, R24
- Pré-condições:
  - P16 não autoriza inspeção visual manual ou operações externas.

Passos:
1. Para repetir a prova disponível, executar check-goal-coverage.
2. Não inferir uso de UI, fornecedor externo ou evento OAM.
3. Usar um Goal posterior autorizado para testes visuais/operacionais se ainda necessários.

**Esperado:** A ausência é registrada sem converter fixture/estrutura em prova operacional.
**Observado:** Não executada checagem visual ou operação externa; limites constam no recibo.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P16_EVIDENCE.json

## Bloqueios / como retomar
- A cobertura atual conserva requisitos essenciais parciais: missão integrada (§1), efeitos semânticos/dinâmicos do Diff Analyzer (§32) e telemetria operacional transversal (§42). — escopo R24 e Definition of Done §56; impedem conclusão e saída final §57 do GOAL 001.; retomar quando Resolver e provar os critérios aplicáveis de §§1, 32 e 42 por seus Goals/evidências autorizados; recalcular cobertura e só então decidir §56/§57.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P16_EVIDENCE.json
- P15 também encontrou catálogo funcional dev divergente, 15 registros KR stale e OAM sem eventos durante a janela de observação. — escopo Pendências registradas em P15 e revalidadas como limites da consolidação.; retomar quando Reconciliar catálogo e 10 grupos KR pela fonte de autoridade e obter evento operacional OAM observável ou prova autorizada; manter o estado parcial até lá.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P15_EVIDENCE.json
