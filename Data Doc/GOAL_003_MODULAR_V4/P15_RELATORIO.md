# P15 — Revalidar arquitetura e produtos

**Resultado: PARCIAL.** Baseline `main` em `b6c7897520d26c89362f1caaec3439a90406d16b`; execução local, sem alteração de comportamento de produto.

## Resultados

- `shared check`: aprovado; Core 1.19.321 e Observability 1.0.71 alinhados.
- Catálogo funcional: `--verify` falhou por identidade/fingerprint divergente em `dev`; leitura focal observou 63 plugins, 45 ativos, 18 tipos de registro, 73 ações, 24 regras atuais e 3 stale.
- Knowledge Review Plan: 16 atuais, 15 stale, 32 referências, 10 grupos únicos, 22 revisões repetidas evitadas; zero indisponíveis. Os stale permanecem pendência de revisão.
- OAM: quatro fontes disponíveis, sem eventos, métricas ou componentes na janela de 1 hora. Disponibilidade da fonte não prova tráfego operacional.
- Cobertura: 67 seções (62 validadas, 5 parciais), 104/104 subrequisitos e 22/22 passos integrados validados; fluxo E2E determinístico comprovado. GOAL 001 permanece incompleto. §§1 e 32 parciais, §42 parcial, §52 validado.
- Oito diagramas anexos mapeados: `attached_layers`, `attached_context`, `attached_agents`, `attached_knowledge`, `attached_oam`, `attached_plugins`, `attached_rumo`, `attached_olx`.
- Corrigida a projeção gerada `workspace/app/apps/web/public/architecture-registry.json`; verificador passou com 25 fluxos (148 nós, 286 relações).
- Testes focais de planejamento, evidência integrada, ownership e observabilidade: 43 aprovados no conjunto focal; o teste de mapa (2) foi repetido isoladamente para conferência, sem somar casos duplicados.

## Teste e limitações

Consulte `P15_COMO_TESTAR.md`, gerado pelo despachante a partir do checkpoint. CLI/fixtures e testes são determinísticos; não houve inspeção visual manual. As divergências do catálogo, registros KR stale e ausência de eventos OAM seguem explícitas, sem PASS global.

## Alterações e Git

Evidências completas e resumo sanitizado em `P15_EVIDENCE.json`; matriz, cobertura, base de conhecimento e progresso atualizados. A projeção arquitetural é a única projeção regenerada. Baseline `b6c7897520d26c89362f1caaec3439a90406d16b`; commit desta etapa será registrado após a criação do checkpoint e do roteiro.
