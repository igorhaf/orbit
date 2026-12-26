# G18 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G18_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T22 · Conferir conectores, saúde e apresentação do CONTROL
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/acm.test.mjs
- Critérios: T22
- Pré-condições:
  - Checkout DEV com Node 22, Git e acesso a loopback. Executar em série. O ensaio usa processos, SQLite e credenciais sintéticas descartáveis.

Passos:
1. Executar na raiz do monorepo. Conferir os cinco casos no TAP, as capacidades declaradas e a separação entre APIs e CLI.
2. Conferir biosRedacted e a autenticação filtrada da BIOS de laboratório exercitada no teste.
3. Em homologação autorizada, provisionar uma conexão de teste por método oficial. Usar o probe de metadados e verificar acesso, validade, cancelamento e classificação de falhas antes de registrar evidência real.
4. Com o grant privado provisionado conforme o manual e autorização do operador, executar node tools/orbit/acm-verify.mjs --grant /caminho/privado/t22-grant.json e conferir accountAccess. Esse comando mede autenticação e acesso ao modelo.

**Esperado:** Conexão real autorizada e adapters locais com saúde, cancelamento, autenticação e metadados comprovados.
**Observado:** Protocolos, saúde sintética, cancelamento, storage, cofre e saída da BIOS passaram. O Codex instalado reportou 0.180.0 em --version. A autenticação real e Claude Code instalado não foram verificados. O novo comando foi exercitado com transporte simulado e comprovou um único GET, recusa de grant vencido e recibo sem credencial.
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
- T22 precisa de conexão isolada expressamente autorizada para verificar autenticação, acesso, integração e cancelamento com provedor real. Nenhuma conta ativa ou segredo foi lido nesta etapa. — escopo T22 · autenticação e operação com conexão real; retomar quando provedor e conexão isolados autorizados pelo operador com escopo e orçamento explícitos. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G18_EVIDENCE.json
- O candidato usa os contratos do ACM e a saída observacional existente da BIOS. A montagem do executor CLI de produção, a administração visual de conexões e a ativação no CONTROL PROD continuam pendentes. — escopo Montagem operacional do ACM; retomar quando host CONTROL homologado e perfil de conectividade provisionado. Evidência: Data Doc/GOAL_003_CONSOLIDADO/G18_EVIDENCE.json
