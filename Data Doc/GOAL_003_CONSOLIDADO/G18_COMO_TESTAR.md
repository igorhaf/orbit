# G18 — Como testar ou checar
Estado declarado: validado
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
2. Executar node --test --test-concurrency=1 tools/orbit/acm.test.mjs para conferir os oito casos isolados.
3. Conferir a evidência de cancelamento do transporte em laboratório e registrar a prova operacional quando houver host autorizado.
4. Executar node tools/orbit/acm-laboratory.mjs em DEV isolado. Abrir o endereço efêmero com o acesso privado do operador. Em Conexões ACM, cadastrar, conectar, verificar, revogar e reconectar a conta sintética. Encerrar com Ctrl+C.

**Esperado:** Confirmar a sessão oficial, consultar o catálogo e exercitar o ciclo administrativo, os adapters e o cancelamento em laboratório.
**Observado:** Codex CLI 0.180.0 confirmou sessão ChatGPT e o App Server devolveu nove entradas de catálogo. O laboratório passou nos oito casos ACM, inclusive os formulários assinados e a remoção do acesso temporário. A suíte do supervisor passou em dois núcleos após falhas de prazo em um núcleo. Operador dispensou testes em provedores reais e provas que exigem sua intervenção até segunda ordem. Inferência e cancelamento remoto dispensados. Ativação PROD sujeita à homologação.
**Estado:** pass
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

## 3. T22 · Prova remota dispensada pelo operador
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G18_RELATORIO.md
- Critérios: T22
- Pré-condições:
  - Na raiz do monorepo, Node 22 e Codex CLI oficial no PATH, com sessão autorizada do próprio operador.

Passos:
1. Conferir os limites da homologação na seção de dispensa do relatório.

**Esperado:** Uso remoto e cancelamento pelo provedor.
**Observado:** Operador dispensou testes em provedores reais e provas que exigem sua intervenção até segunda ordem. Inferência e cancelamento remoto dispensados. Ativação PROD sujeita à homologação.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G18_EVIDENCE.json
