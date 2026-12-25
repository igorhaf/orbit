# G13 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G13_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T12 · Comparar revisões e reconstruir o histórico
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs ucs cards-demo
- Critérios: T12
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, usar Node 22.22 ou a versão suportada no repositório, Git e dependências locais do Forge.
  - Usar PostgreSQL 16 de ensaio com ORBIT_TEST_PG16_BIN apontando para o diretório com pg_ctl, initdb e postgres. Executar como usuário comum, em série, com porta efêmera e diretório temporário gravável.

Passos:
1. Executar a CLI na raiz. Conferir ok, revisions, cardDiffFields, metadataTags e codeCommits.
2. Conferir attempts. Somente a execução elegível com alteração tem commit. A tentativa sem alteração deixa noChange verdadeiro e a interrompida mantém partial verdadeiro.
3. Para revisar os casos de erro, executar node --test --test-concurrency=1 tools/orbit/cards-json.test.mjs. O ensaio testa escopo, caminho excluído e adulteração de trailer.

**Esperado:** Duas revisões, nove tags UCS, um vínculo completo de código e histórico de tentativas sem commit.
**Observado:** Dois snapshots e sete tentativas; diff textual no title; nove tags UCS e um vínculo de código. O ensaio rejeitou vínculo com adulteração de revisão, tentativa sem mudança, escopo de outro Grupo e diff com caminho excluído.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G13_EVIDENCE.json

## 2. T16 · Conferir o recibo de execução e a filtragem
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs ucs cards-demo
- Critérios: T16
- Pré-condições:
  - Na raiz de um checkout DEV autorizado, usar Node 22.22 ou a versão suportada no repositório, Git e dependências locais do Forge.
  - Usar PostgreSQL 16 de ensaio com ORBIT_TEST_PG16_BIN apontando para o diretório com pg_ctl, initdb e postgres. Executar como usuário comum, em série, com porta efêmera e diretório temporário gravável.

Passos:
1. Executar a mesma CLI e inspecionar o bloco private. Conferir retainedEvents, omittedEvents, omittedFields, contextHash e changedPaths.
2. Consultar as asserções em tools/orbit/cards-json-fixture.mjs. O processo emite eventos de ferramenta, mensagem e resultado e bloqueia acesso privado fora da política.
3. Conferir que o relatório e o JSON persistente contêm contagens e recibos do laboratório. O teste inspeciona o envelope de cada tag antes da limpeza do repositório temporário.

**Esperado:** Eventos de ferramenta, mensagem e resultado autorizados no banco privado; metadados revisados no Git; omissões mensuráveis.
**Observado:** Um subprocesso emitiu eventos sintéticos no formato Codex CLI e executou uma ferramenta local. Três eventos autorizados foram guardados byte a byte, três eventos e dois campos foram excluídos. O manifesto conferiu e os tags de metadados de engenharia não receberam texto privado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G13_EVIDENCE.json
