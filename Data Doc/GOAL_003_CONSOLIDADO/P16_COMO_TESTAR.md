# P16 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/P16_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. R23 — conferir matriz, checkpoints e síntese
- Modo: cli
- Local/comando/rota: Raiz do monorepo; GOAL_001_COVERAGE_MATRIX.json e checkpoints consolidados
- Critérios: R23
- Pré-condições:
  - Python 3
  - Matriz atualizada e arquivos P06/P07/P14/P15 presentes

Passos:
1. Executar python3 tools/orbit/architecture/check-goal-coverage.mjs --live-bindings.
2. Conferir 67 requisitos e estados, 104 subrequisitos e 22 passos na saída e matriz.
3. Conferir entradas P06/P07/P14/P15 e P16 em consolidadoRetomadas sem alterar recibos arquivados.

**Esperado:** Consolidar os estados reais e manter parciais e vínculos de evidência.
**Observado:** 62/67 validados, cinco parciais, 104/104 subrequisitos e 22/22 passos; entrada P15 única; P07 validado; P06/P14/P15 parciais.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## 2. R24 — decisão de encerramento e síntese
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/P16_RELATORIO.md
- Critérios: R24
- Pré-condições:
  - Conferir estados das seções 1, 32, 42, 56 e 57 na matriz atual

Passos:
1. Verificar estado PARCIAL de §§1, 32 e 42.
2. Verificar que §56 e §57 continuam parciais e que relatório não declara fechamento.
3. Contar a síntese executiva e conferir condições de retomada.

**Esperado:** Não encerrar GOAL 001 enquanto critérios essenciais estiverem parciais.
**Observado:** GOAL 001 explicitamente ativo/parcial; §§1, 32, 42, 56 e 57 parciais.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json

## Bloqueios / como retomar
- §§1, 32 e 42 ainda não têm evidência integral; §56/§57 dependem desses critérios. — escopo Encerramento GOAL 001 e respectiva saída final; não impede Goals independentes do GOAL 003.; retomar quando Resolver os requisitos pelos Goals autorizados, revalidar a matriz real e recalcular §56/§57.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P16_EVIDENCE.json
- Catálogo funcional dev, fontes KR stale e telemetria sem receipts seguem pendentes conforme P15. — escopo R21 e governança/evidência integrada.; retomar quando Reconciliar cada fonte pelo owner e obter telemetria correlacionada atual.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/P15_EVIDENCE.json
