# P15 — Revalidar arquitetura e produtos

Resultado **parcial** no corte `main/4bc3d5e6221e33dae411c456f03f99be10f2a5c4`. `shared check` passou para cinco pacotes, sem updates, locks ou diagnósticos. O verificador do Architecture Registry confirmou projeção sincronizada em 25 fluxos. `check-goal-coverage --live-bindings` reportou 62 de 67 seções validadas, cinco parciais, 104/104 subrequisitos e 22/22 passos integrados; declara que GOAL 001 não está completo. Esses agregados não removem bloqueios de R10/R20.

`catalog --functional --verify` falhou para identidade/fingerprint de `dev`. `knowledge review-plan --all --limit 100` encontrou 26 fontes stale em 32 grupos (125 referências, 1 grupo indisponível); 1.501 observações de fonte foram reutilizadas pelo plano. Nenhum registro foi reconciliado nesta etapa, pois cada fonte exige revisão de seu proprietário.

A leitura OAM de uma hora respondeu às quatro fontes nativas, com dois eventos de amostra e dois eventos métricos, mas zero recibos observados entre nove relações instrumentadas. A evidência não demonstra telemetria integrada em uma execução end-to-end. `core verify` sem `--run` apenas planejou as verificações; scaffold e gate permanecem `planned`. Não alegar validação Forge→Core executada.

P06/R10 segue parcial pela captura histórica truncada e hash divergente; P14/R20 segue parcial por ausência de evento OLX atual e estado de sessão não exposto. O mapeamento dos oito diagramas foi conferido pelo registry e fluxo de 25 projeções, mas não prova todos os aspectos visuais. Sem inspeção de UI nesta trilha. Evidências e contagens em `P15_EVIDENCE.json`; roteiro gerado por dispatch. Não houve escrita em registry funcional, conhecimento, OAM ou runtime.
