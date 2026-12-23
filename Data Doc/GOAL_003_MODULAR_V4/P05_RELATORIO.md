# P05 — Efeitos e contratos no Diff Analyzer

Estado validado para os critérios R08 e R09 em fixtures locais. Baseline main/d90a14fb6abdf09c29a88ffafea3626d95c3faab. P02 continua parcial conforme seu checkpoint.

## Delta e decisão

As evidências históricas de inicialização e namespaces permanecem intactas. O código atual ainda perdia inversões entre declarações com conteúdo idêntico, tratava mudanças de nomes computados como invisíveis quando o corpo permanecia igual e agregava namespaces não confirmados sem informar se houve acesso dinâmico, escape ou limite de membros. O contrato de telemetria também podia rejeitar os aliases configurados em P04, efeitos de inicializadores que mudavam apenas a assinatura e um site que acumulava ciclo e limite.

- O DA registra e compara a ordem relativa dos inicializadores comuns a cada snapshot, em dependências estáticas de módulo, ações de inicialização no módulo, campos estáticos, campos de instância, blocos estáticos e definição de membros computados/decorados. A observação sintática gera revisão de ordem, com linhas limitadas e sem divulgar expressões. Declarações adicionadas, removidas ou modificadas continuam no fluxo existente.
- A análise de efeitos classifica acessos indexados, propriedade/receptor, chamadas de membro, acessos opcionais, import dinâmico, nomes computados e inicializadores de decoração/herança. Mudanças nos contratos públicos em execução têm public-contract-review; provas primitivas preservam seu escopo. A comparação de namespace explicita dynamic-member, namespace-escape e member-limit, sem divulgar alias ou consulta.
- Para o contrato vigente do Forge, os contadores de comportamento particionam apenas símbolos com implementação alterada. Efeitos em assinatura permanecem na análise inteira e na revisão semântica. semanticModuleAliases soma todas as classes de aliases observados, incluindo os não relativos. Um site com ciclo e limite é contabilizado uma vez na categoria ciclo; o detalhe reexportCycleAndLimitSites preserva os dois motivos. Isso conserva a validação dos contadores e evita duplicidade.

## Verificação

Comando: node --test tools/orbit/diff-analysis.test.mjs tools/orbit/architecture-observation.test.mjs. 85 aprovados, zero falhas. As fixtures sintéticas executaram apenas código criado para os testes: ordem de inicialização de módulo/classe mudou exatamente como o DA apontou, import/reexport ESM em diretório temporário trocou ordem, getters e receptores mudaram resultados e a troca de nome computado modificou a interface pública observada. A suíte inclui as regressões anteriores de limites e namespaces; a evidência detalha motivos explícitos, ciclo+limite por site e validação local de três payloads reais do analisador no contrato Forge. Sem consultas a serviços ou execução de fontes do produto durante a análise.

O limite de prova continua sendo estático para as fontes analisadas. A ordem observada não certifica emissão pelo compilador, efeitos de módulos arbitrários, igualdade de comportamento nem contratos de produção. As fixtures mostram mudanças concretas de comportamento em cenários controlados. A prova histórica de OAM não foi repetida.

## Conciliação e continuidade

As quatro revisões compartilhadas afetadas foram conciliadas pelo fluxo KR de entrega, teste com escopo e revisão explícita: architecture-operations r127, deterministic-efficiency r155, structural-diff r102, product-registry-health r19. Os quatro recibos registraram 85/85 no mesmo conjunto de fontes pertinentes. O plano local posterior registra 21 atuais, 8 obsoletos e zero indisponíveis. Os catálogos funcionais dev/prod continuam com fontes obsoletas provenientes do P02 e também referenciam as mudanças DA/telemetria de P04/P05. Sua conciliação conjunta aguarda a validação P02; README fora do escopo também permanece pendente. O escopo P05 valida as fixtures e o contrato local, sem homologação integrada de produto. Nenhum pacote distribuído foi alterado em P05.

O detalhe dos testes, hashes, arquivos KR e evidências está em P05_EVIDENCE.json. A matriz GOAL 001 foi atualizada de forma aditiva, sem fechar o requisito global 32. Conforme instrução Git do operador, o checkpoint será publicado ao concluir P05.
