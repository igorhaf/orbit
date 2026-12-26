# G20 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G20_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Console · Preferência, disponibilidade e seleção manual
- Modo: cli
- Local/comando/rota: node tools/orbit/mpr-console.mjs --selector 50
- Critérios: T23, T25, T26, T28
- Pré-condições:
  - No checkout DEV, usar Node 22.22.1 com dependências locais do Forge e SQLite. Dados do console são sintéticos.

Passos:
1. Na raiz do monorepo, executar o comando. Trocar 50 por 1 e 100 e conferir a linha escolhida.
2. Repetir com --mode codex e --mode claude. Conferir os motivos de exclusão das demais rotas. Repetir com --mode off e --scenario no-access.
3. Conferir --mode preferred --choice strong --selector 100 e depois --mode manual --choice strong --scenario effort.
4. Conferir --mode manual --choice paid --scenario unknown-price e --scenario quota. Adicionar --json para inspecionar a fórmula e os motivos por candidato.

**Esperado:** Variar o peso econômico dentro dos gates. Recusar um esforço ou custo obrigatório ausente e preservar a preferência autorizada.
**Observado:** Doze combinações da CLI foram processadas. Perfis exclusivos Codex e Claude e seleção automática funcionaram com um envio por vez. Há quatro opções sintéticas. Reuso local verificou o escopo e a evidência. Trabalho sem rota permaneceu em espera. O seletor 1, 50 e 100 escolheu basic, strong e expert nesta ordem. A política de tarefa preservou teto e mínimos herdados. Reservas compartilhadas e tentativas impediram um novo gasto. Esforço ausente, capacidade insuficiente, perfil sem autorização e valor API obrigatório desconhecido excluíram a ligação. Quota de assinatura foi separada da moeda.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G20_EVIDENCE.json

## 2. Regressão de conectividade, tarifa e orçamento
- Modo: fixture
- Local/comando/rota: taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/acm.test.mjs tools/orbit/dmr.test.mjs tools/orbit/mpr.test.mjs
- Critérios: T23, T25, T26, T27, T28
- Pré-condições:
  - Usar Node 22 com SQLite, diretório temporário gravável, acesso a loopback e Git em DEV. O comando limita os arquivos a uma execução por vez.

Passos:
1. Rodar o comando na raiz. Conferir as 35 aprovações. Verificar a sequência de política, decisão e conta antes de transporte.
2. Confirmar recebimento de dois IDs locais diferentes no cooldown, correção local antes de ampliação, bloqueios de janela, pagamento, retry e integridade após falha.
3. Conferir que no cenário de queda sem confirmação a nova construção do host aguarda conciliação. Em G19 o laboratório reutiliza formulários de operador temporários.

**Esperado:** O fluxo preserva teto de contexto, validação e retry mesmo em 100. Dados inelegíveis ficam fora do conector. O laboratório testa somente perfis locais.
**Observado:** 35 casos aprovados. A API paga, a conta alternativa e o contexto fora da ACL foram recusados antes da saída. A retomada autorizada utilizou um bloco obrigatório, a mesma instância e a mesma definição do agente. O operador dispensou acessos reais aos provedores e provas que exigem intervenção manual até nova ordem. Casos de validação local com contas, chaves, tarifas e respostas sintéticas. Sem promoção.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G20_EVIDENCE.json

## 3. Retomar após falha com G16 e G17
- Modo: cli
- Local/comando/rota: taskset undefined
- Critérios: T27, T28
- Pré-condições:
  - Definir ORBIT_TEST_PG16_BIN para uma distribuição nativa PostgreSQL 16 isolada com postgres, pg_ctl e initdb. Rodar como usuário sem privilégios com diretório temporário privado.

Passos:
1. Na raiz, rodar o comando. O teste inicializa e encerra um cluster descartável acessível por socket privado.
2. Conferir a falha simulada de limite na segunda conexão, a interrupção após a confirmação do efeito e o pacote de continuação entregue à terceira.
3. No diagnóstico conferir attempts=2, handoff=1, samePrincipal=true, sameInstance=true, authorizedBlocks=1, replayed=0. Confirmar ausência do bloco opcional no segundo envio.

**Esperado:** Conciliar os efeitos do checkpoint antes de transferir e reautorizar o pacote sob a mesma identidade.
**Observado:** Caso integrado passou em PostgreSQL 16.2. O ensaio de timeout descartou texto tardio. O circuito recusou repetição. No ensaio de retomada PostgreSQL, uma instância nova conciliou o recibo já confirmado e preservou duas tentativas distintas sem repetir o efeito. O operador dispensou acessos reais aos provedores e provas que exigem intervenção manual até nova ordem. Casos de validação local com contas, chaves, tarifas e respostas sintéticas. Sem promoção.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G20_EVIDENCE.json

## 4. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G20_RELATORIO.md
- Critérios: T23, T25, T26, T27, T28
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** O operador dispensou acessos reais aos provedores e provas que exigem intervenção manual até nova ordem. Casos de validação local com contas, chaves, tarifas e respostas sintéticas. Sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G20_EVIDENCE.json
