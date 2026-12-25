# G11 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G11_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. T07 · Recuperar processos com ambos os hosts indisponíveis
- Modo: cli
- Local/comando/rota: node tools/orbit/control-candidate.mjs test
- Critérios: T07
- Pré-condições:
  - Checkout DEV limpo, Linux, Git e Node 22.22. Dependências locais do Workspace instaladas. Portas efêmeras e diretório temporário privado disponíveis. Executar os ensaios em série.

Passos:
1. Executar o comando e verificar os casos T07 no TAP.
2. Conferir hosts, api e bios com os dois filhos HTTP parados. Conferir a ação de recuperação pela BIOS e a saúde posterior.
3. Conferir a rejeição de repetição divergente, origem indevida, geração vencida e trava ocupada. Comparar os hashes após compensação e revisar o teste de retomada.

**Esperado:** BIOS e API independentes. Somente ações válidas recuperam os filhos. Compensação restaura a imagem saudável e o histórico identifica a falha.
**Observado:** Com Forge e Workspace descartáveis parados, a BIOS autenticada e a API responderam. A recuperação funcionou. A falha induzida compensou a operação com o hash anterior.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G11_EVIDENCE.json

## 2. T08 · Restringir candidatos e restaurar o supervisor externo
- Modo: cli
- Local/comando/rota: node tools/orbit/control-candidate.mjs test
- Critérios: T08
- Pré-condições:
  - Checkout DEV limpo, Linux, Git e Node 22.22. Dependências locais do Workspace instaladas. Portas efêmeras e diretório temporário privado disponíveis. Executar os ensaios em série.

Passos:
1. Usar a mesma execução de T07 e localizar os casos T08.
2. Conferir as duas prévias, a autoridade, a recusa de mutações e a ausência de conexão administrativa.
3. Verificar o ensaio do bootstrap externo, as duas aprovações e o retorno à versão anterior após a falha de saúde.

**Esperado:** DEV e HOMOLOG ficam em leitura sintética. O bootstrap restaura o supervisor validado. Ações de host permanecem bloqueadas.
**Observado:** As duas prévias recusaram escrita. O bootstrap externo verificou duas assinaturas e restaurou a versão saudável após falha. Autoridade real desativada.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G11_EVIDENCE.json

## 3. T09 · Reiniciar pelo Workspace e conferir a BIOS
- Modo: cli
- Local/comando/rota: node --test --test-concurrency=1 tools/orbit/control-integration.test.mjs
- Critérios: T09
- Pré-condições:
  - Checkout DEV limpo, Linux, Git e Node 22.22. Dependências locais do Workspace instaladas. Portas efêmeras e diretório temporário privado disponíveis. Executar os ensaios em série.

Passos:
1. Executar na raiz. A integração usa a tela /environments e autorização de ensaio.
2. Conferir no TAP uma submissão, mudança do PID e o mesmo operationId no histórico e no recibo.
3. Conferir o resultado offline após encerrar a API e a ausência de mutações no host. Para inspeção visual usar docs/acceleration/control.md em DEV isolado.

**Esperado:** Uma confirmação dispara um reinício descartável por CONTROL. Ambos os históricos concordam. A indisponibilidade bloqueia o gerenciamento.
**Observado:** A confirmação da página gerou uma chamada, PID diferente e recibo done comum à BIOS e ao Workspace. API offline devolveu 503 com zero mutações nativas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G11_EVIDENCE.json
