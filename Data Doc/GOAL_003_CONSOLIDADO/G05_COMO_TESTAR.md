# G05 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G05_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Commit de Card versionado e trailers
- Modo: fixture
- Local/comando/rota: workspace/app/apps/api/src/git/versioning.spec.ts e draft.spec.ts
- Critérios: T12
- Pré-condições:
  - Dependências instaladas em workspace/app.
  - Fixture Git usa diretório temporário privado e identidade sintética.

Passos:
1. Executar a bateria focada registrada em G05_EVIDENCE.json.
2. Verificar o subject [CARD][09909] e Card-Version no commit temporário.

**Esperado:** Código permanente e revisão aparecem no commit; no-op não cria commit adicional.
**Observado:** 7/7 testes passaram; commit temporário contém código e Card-Version; T12 fixture confirma no-op.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G05_EVIDENCE.json

## 2. Tag formal, manifesto e recuperação de recibo
- Modo: fixture
- Local/comando/rota: workspace/app/apps/api/src/git/versioning.spec.ts
- Critérios: T12
- Pré-condições:
  - Git disponível localmente.
  - DB simulado só para a borda de indexação; nenhuma conexão externa.

Passos:
1. Executar a bateria focada registrada em G05_EVIDENCE.json.
2. Conferir o objeto tag anotado e Manifest-SHA256.
3. A fixture falha uma inserção, repete a operação e valida recuperação idempotente.

**Esperado:** Namespace SemVer, manifesto verificável e recibo único; tag divergente é rejeitada.
**Observado:** Tag anotada criada; retry recuperou recibo e repetição reutilizou o mesmo ID.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G05_EVIDENCE.json

## 3. Projeções e compilação API
- Modo: cli
- Local/comando/rota: Raiz do monorepo
- Critérios: T12
- Pré-condições:
  - Node e dependências já instalados em workspace/app.

Passos:
1. Executar node tools/orbit/cli.mjs shared check.
2. Executar o comando tsc registrado em G05_EVIDENCE.json.
3. Executar git diff --check.

**Esperado:** Projeções sem drift, TypeScript sem erros e diff sem whitespace inválido.
**Observado:** shared check ok; tsc exit 0; git diff --check sem saída.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G05_EVIDENCE.json

## 4. Conferência visual/operacional
- Modo: document
- Local/comando/rota: G05_COMO_TESTAR.md; não há tela GVM dedicada nesta etapa.
- Critérios: T12
- Pré-condições:
  - Sem efeitos remotos: usar somente fixture temporária documentada.

Passos:
1. Executar o comando focado descrito no roteiro.
2. Conferir o objeto da tag, trailers, manifesto e recibo reproduzidos pela fixture.

**Esperado:** Os resultados locais podem ser conferidos sem publicar ou criar refs no repositório do operador.
**Observado:** Fixture reproduz os comportamentos; UI autenticada não executada nem prevista no contrato G05.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G05_EVIDENCE.json
