# G23 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G23_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Revisão de contrato e atualização seletiva
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/oke.test.mjs tools/orbit/epr-links.test.mjs tools/orbit/ucs.postgres.test.mjs tools/orbit/historical-context.test.mjs tools/orbit/knowledge.test.mjs tools/orbit/ucs.test.mjs
- Critérios: T32
- Pré-condições:
  - Node 22, Git e PostgreSQL 16 isolado. Definir ORBIT_TEST_PG16_BIN com o diretório de binários DEV. Usuário comum com memória temporária gravável.

Passos:
1. Na raiz do repositório executar a suíte. Conferir o diagnóstico T32 com as revisões Git e os manifestos original e atualizado.
2. No cenário registrado, confirmar quatro nós afetados pela alteração do mínimo de 2 para 5. O campo extra isolado não demanda nova projeção.
3. Conferir registro atual e histórico, permissão revogada, limite, consulta lexical por minimum e ausência de campos protegidos.

**Esperado:** Invalidar só a regra, guarda, mapa e página compilada. Conservar a nota, o dado privado independente e o manifesto anterior.
**Observado:** 38 testes aprovados em série. Quatro afetados, quatro invalidados, uma nota e um fato independente preservados. O histórico retornou 2 e o atual 5.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G23_EVIDENCE.json

## 2. Card que altera um contrato
- Modo: cli
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/epr-links.test.mjs
- Critérios: T32
- Pré-condições:
  - O PostgreSQL descartável usa socket privado. A execução de agente e o catálogo operam com dados sintéticos, sem rede de fornecedor.

Passos:
1. Desde a raiz executar o cenário. Conferir que a execução sem EVR, o julgamento incompleto e o escopo divergente foram rejeitados.
2. Conferir o diagnóstico do Card v1, a árvore do Git e as quatro projeções autorizadas. Verificar os hashes de origem e a referência causal do portal.

**Esperado:** O Card muda o contrato após prova independente. A composição entrega a mudança autorizada e conserva o histórico.
**Observado:** Passou com revisão real de Card, EVR completo, checkpoint PG, prova EPR e alteração do mínimo de 2 para 4.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G23_EVIDENCE.json

## 3. Conciliação, isolamento e leitura offline
- Modo: fixture
- Local/comando/rota: ORBIT_TEST_PG16_BIN=/var/tmp/orbit-g34-IbYUoWz5/bin taskset -c 0 nice -n 12 node --test --test-concurrency=1 --test-reporter=spec tools/orbit/oke.test.mjs
- Critérios: T32
- Pré-condições:
  - Usar o mesmo laboratório e checkout isolado. A consulta de conhecimento ocorre pelo método slice em tools/orbit/oke.mjs.

Passos:
1. Executar o arquivo de teste. Verificar a recusa de interpretação pendente, a leitura com contrato de dados desativado e o ensaio de rollback.
2. Observar o resultado após uma falha informada por contexto e conferir a página e o mapa obsoletos. A busca histórica usa o recibo entregue e a permissão atual.

**Esperado:** Preservar domínio, autoridade, privacidade e fechamento transitivo. Mostrar referências para futura atualização pelo OKP.
**Observado:** A publicação concorrente produziu uma revisão. Uma falha no mapa reverteu também os dois nós anteriores. A invalidação retirou mapa e guia, conservou a guarda e permitiu a leitura histórica.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G23_EVIDENCE.json

## 4. Limites da validação remota
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G23_RELATORIO.md
- Critérios: T32
- Pré-condições:
  - Dispensa do operador ativa até segunda ordem.

Passos:
1. Ler fontes e limitações do contrato DEV. Verificar a dispensa de acesso externo e checagem pessoal.
2. Preservar a exigência de autorização do host e gates de promoção antes de qualquer uso operacional.

**Esperado:** Manter integrações reais e etapas manuais sujeitas à decisão do operador.
**Observado:** Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G23_EVIDENCE.json
