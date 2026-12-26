# G18 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G18_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T22 · Conferir conectores, saúde e apresentação do CONTROL
- Modo: cli
- Local/comando/rota: node tools/orbit/acm-codex-status.mjs
- Critérios: T22
- Pré-condições:
  - Na raiz do monorepo, Node 22 e Codex CLI oficial no PATH, com sessão autorizada do próprio operador.

Passos:
1. Executar o comando na raiz e conferir authenticated, version e catalogEntries no recibo.
2. Executar node --test --test-concurrency=1 tools/orbit/acm.test.mjs para conferir os seis casos isolados.
3. Conferir a evidência de cancelamento do transporte em laboratório e registrar a prova operacional quando houver host autorizado.

**Esperado:** Conexão real autorizada e adapters locais com saúde, cancelamento, autenticação e metadados comprovados.
**Observado:** Codex CLI 0.180.0 confirmou sessão ChatGPT e o App Server devolveu nove entradas de catálogo. Seis testes sintéticos passaram. Acesso de inferência e cancelamento remoto permanecem pendentes.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G18_EVIDENCE.json

## 2. T28 · Recusar transferência e faturamento não autorizados
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/acm.test.mjs
- Critérios: T28
- Pré-condições:
  - Checkout DEV com Node 22, Git e acesso a loopback. Executar em série. O ensaio usa processos, SQLite e credenciais sintéticas descartáveis.

Passos:
1. Conferir deniedBeforeVault e onlyProvider. Os casos recusam conta paga, troca de fornecedor, faturamento divergente, finalidade e escopo.
2. Conferir rateLimitMs, timeout, canceled, revoked, rotated e biosRedacted. A segunda instância do ACM deve observar a geração revogada.

**Esperado:** Nenhum acesso ao cofre ou tráfego ocorre para pedidos recusados. Revogação e escopo impedem reaproveitar outra conta.
**Observado:** Os pedidos fora da política foram bloqueados antes do cofre e do transporte. As provas confirmaram circuito por limite, timeout, cancelamento, revogação, rotação e redação de metadados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G18_EVIDENCE.json

## Bloqueios / como retomar
- Consulta de metadados autorizada e realizada. A verificação de inferência e cancelamento real exige autorização específica para uma operação com o fornecedor. — escopo T22 · autenticação e operação com conexão real; retomar quando Escopo de inferência e orçamento definidos pelo operador, com executor de teste isolado.. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G18_EVIDENCE.json
- O candidato usa os contratos do ACM e a saída observacional existente da BIOS. A montagem do executor CLI de produção, a administração visual de conexões e a ativação no CONTROL PROD continuam pendentes. — escopo Montagem operacional do ACM; retomar quando host CONTROL homologado e perfil de conectividade provisionado. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G18_EVIDENCE.json
