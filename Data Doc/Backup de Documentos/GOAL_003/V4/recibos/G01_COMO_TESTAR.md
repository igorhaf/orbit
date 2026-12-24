# G01 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/G01_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Repetir validação estrutural e automação do inventário
- Modo: cli
- Local/comando/rota: Raiz do repositório; `python3 scripts/roadmap.py validate`, `python3 scripts/test_roadmap.py`, `python3 scripts/test_dispatch.py` e `python3 scripts/roadmap.py inventory --checkpoints "Data Doc/GOAL_003_MODULAR_V4" --baseline HEAD`
- Critérios: T38
- Pré-condições:
  - Python 3 disponível; checkout local e checkpoints atuais.
  - Os comandos são somente leitura, exceto a execução dos testes temporários.

Passos:
1. Executar `python3 scripts/roadmap.py validate`.
2. Executar os dois arquivos de teste Python.
3. Executar inventory duas vezes sobre o mesmo estado e comparar `inventoryFingerprint`.
4. Para delta, salvar a primeira saída JSON fora do repo e informar seu caminho em `--previous` na segunda execução.

**Esperado:** Roadmap válido; 15 testes roadmap e 10 despacho passam; as duas fingerprints coincidem e o delta lista alterações sem ocultar referências ausentes.
**Observado:** Validação reportou 52 etapas e 111 critérios. 15 testes roadmap e 10 despacho passaram. Duas execuções idênticas deram fingerprint igual, inventário status ok com 12 checkpoints, 187 referências e zero ausentes; comparação anterior reutilizou 187 referências e 12 checkpoints.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G01_EVIDENCE.json

## 2. Comparar suites unitárias estáveis antes e depois e checks de compatibilidade
- Modo: cli
- Local/comando/rota: Raiz; listas de testes definidas nos `apps/api/package.json` dos quatro runtimes; seleções Web registradas em `/tmp/orbit-g01-impact.json`
- Critérios: T01
- Pré-condições:
  - Dependências Node já presentes nos runtimes.
  - Para Web, definir `TSX_TSCONFIG_PATH=apps/web/tsconfig.json` no cwd de cada runtime.

Passos:
1. Usar os mesmos arquivos unitários API em Forge, Workspace, Gastro e Rumo nos snapshots antes/depois.
2. Executar os comandos Web unitários selecionados pelo `impact` com o TSX_TSCONFIG_PATH indicado.
3. Executar os oito comandos tsc --noEmit API/Web apontados por impact e `node scripts/verify-plugin-compatibility.mjs`.

**Esperado:** Sem falhas novas; contagens API antes/depois iguais; suítes Web direcionadas, typechecks e compatibilidade passam.
**Observado:** API antes/depois: 2.391 testes por rodada, 0 falhas; 171 testes Web passaram; 8/8 typechecks e plugin compatibility passaram.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G01_EVIDENCE.json
