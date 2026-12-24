# P15 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_MODULAR_V4/P15_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Checar consistência compartilhada e projeção arquitetural
- Modo: cli
- Local/comando/rota: Raiz; `node tools/orbit/cli.mjs shared check` e `node tools/orbit/architecture/generate-diagrams.mjs --check-projection`
- Critérios: R21
- Pré-condições:
  - Checkout do repositório em main.
  - Comandos somente leitura após projeção já sincronizada.

Passos:
1. Executar shared check.
2. Executar o verificador de projeção.
3. Conferir versões e quantidade de fluxos.

**Esperado:** Pacotes compartilhados alinhados e projeção sincronizada.
**Observado:** Shared check aprovado; projeção sincronizada com 25 fluxos.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P15_EVIDENCE.json

## 2. Verificar catálogo, KR e telemetria operacional
- Modo: cli
- Local/comando/rota: Raiz; comandos `catalog --functional --verify`, `knowledge review-plan --all --limit 100`, `observability verify --hours 1 --actor-bootstrap` via Orbit CLI
- Critérios: R21, R22
- Pré-condições:
  - Acesso local ao CLI autorizado; consultas sem efeitos materiais.

Passos:
1. Executar os três comandos.
2. Conferir divergência do runtime dev, contagens stale e disponibilidade/eventos OAM.
3. Preservar estados parciais/sem amostras no recibo.

**Esperado:** Consistência atual demonstrada ou lacunas explícitas.
**Observado:** Catálogo dev divergente; 15 KR stale; fontes OAM disponíveis e zero eventos, métricas ou componentes.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P15_EVIDENCE.json

## 3. Revalidar cobertura integrada e testes determinísticos
- Modo: fixture
- Local/comando/rota: Raiz; `node tools/orbit/architecture/check-goal-coverage.mjs --live-bindings` e Node test runner indicados em P15_EVIDENCE.json
- Critérios: R22
- Pré-condições:
  - Bindings e fixtures locais acessíveis.
  - Não misturar execuções distintas.

Passos:
1. Rodar cobertura live-bindings.
2. Rodar quatro arquivos de teste focais e planejamento-map.
3. Conferir §§1, 32, 42 e 52 e os 22 passos integrados.

**Esperado:** Cobertura e testes correspondem aos recibos, mantendo parciais existentes.
**Observado:** 43 testes + 2 mapa passaram; 22 passos validados; 62/67 seções validadas, 5 parciais; §52 validado.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P15_EVIDENCE.json

## 4. Checagem manual visual/operacional em DEV
- Modo: cli
- Local/comando/rota: Sem rota UI autorizada nesta trilha; usar recibos locais e comandos CLI acima.
- Critérios: R21, R22
- Pré-condições:
  - Nenhuma inspeção visual manual autorizada em P15.

Passos:
1. Ler P15_EVIDENCE.json.
2. Reexecutar os comandos somente leitura e comparar contagens/hashes.
3. Para interface, aguardar etapa autorizada com teste funcional automatizado.

**Esperado:** Resultados locais reproduzíveis sem operação externa ou inspeção manual.
**Observado:** Não executada checagem visual manual; cobertura feita por CLI e testes locais.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/P15_EVIDENCE.json

## Bloqueios / como retomar
- Catálogo funcional `dev` falha identidade/fingerprint; 3 regras stale e 15 registros KR stale em 10 grupos. OAM tem fontes disponíveis, mas nenhuma amostra na janela. — escopo R21 catálogo/KR; R22 prova de operação observada.; retomar quando Reconciliar o catálogo `dev` pela fonte autoritativa, revisar os 10 grupos KR stale e obter telemetria operacional observável ou comprovação autorizada; repetir os checks focais.. Evidência: Data Doc/GOAL_003_MODULAR_V4/P15_EVIDENCE.json
