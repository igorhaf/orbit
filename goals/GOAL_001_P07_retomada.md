# GOAL 001.P07 — [Execução] Integrar o resultado do Diff Analyzer

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: High | Standard.**
**Justificativa:** Integração transversal de impact e gates críticos.
**Dependências fortes:** P05.
**Dependências de revisão:** P06, inventário reconstruído com revisão histórica pendente.
**Perfil ativo:** agents/engenharia.md — sem spawn.
**Escalonamento somente sob aprovação:** GPT-6.3 Astra / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 consolidado. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P07. Não solicitar leitura integral do GOAL 001.

Skills:
- skills/orbita-retomada/SKILL.md
- skills/orbita-contracts/SKILL.md
- skills/orbita-git-release/SKILL.md
- skills/orbita-forge-boundary/SKILL.md
- skills/orbita-evidence/SKILL.md

## Retomada consolidada

Partir do P05 validado e ler a reconstrução do P06 como insumo de revisão. R10 tem uma lacuna de proveniência histórica. O programa permite executar R11 com casos atuais e rastreáveis. Registrar a limitação de R10 em seu relatório e preservar a decisão de revisão para os casos ambíguos.

Ler `P06_RECONSTRUCAO.json` e `P06_CHECKPOINT.json` na pasta de recibos. Registrar no relatório a revisão das entradas e os respectivos hashes.

O commit 4cf99431 entregou a integração auxiliar. Ler primeiro GOAL_AUX_INTEGRACAO_DIFF_CHECKPOINT.json, GOAL_AUX_INTEGRACAO_DIFF_EVIDENCE.json e GOAL_AUX_INTEGRACAO_DIFF_RELATORIO.md no arquivo de recibos. Conferir Git, entradas, versões e escopo antes de reusar as 153 verificações focadas. O CLI real planejou verificações e a DSR local fez autochecagem. O Gate operou em repositórios temporários. Confirmar para R11 a base e o impactDigest nos cinco consumidores. Revisar os vínculos de cache, importação e recusa por revisão divergente. Demonstrar a seleção de testes, os riscos, a migração, a projeção e o bloqueio do caso ambíguo. Registrar limites da promoção e do estado operacional. Concluir com checkpoint próprio e verificação por critério.

Consultar os recibos históricos em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/`. Aplicar esse prefixo também às referências internas da pasta antiga.

## Implementação / verificação
Rastreie a saída real de impact até PCE, DSR, Validation Engine, OKE e Integration Gate. Corrija lacunas de consumo. Teste um caso seguro e outro ambíguo, incluindo seleção de testes, riscos, migrações e projeções. Demonstre que a decisão usa a mesma revisão de origem e que casos incertos impedem promoção indevida. Reavalie §32 com evidências e registre os limites restantes.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R11 | Consumir impact nos cinco consumidores com casos seguro e ambíguo | PCE, DSR, Validation Engine, OKE e Integration Gate usam a mesma revisão; migrações/projeções/testes/riscos e gate corretos. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Checagem operacional de R11

1. Na raiz, consultar `git show --stat 4cf99431` e abrir a seção “Como conferir” de `GOAL_AUX_INTEGRACAO_DIFF_RELATORIO.md` nos recibos. Conferir as entradas do recibo com a revisão observada.
2. Na prova segura, comparar a revisão e o impactDigest nos cinco consumidores. Registrar também quais testes, riscos e projeções cada consumidor selecionou.
3. Na prova isolada de importação ambígua, verificar a recusa do Gate e o motivo. Anotar comando, ambiente e saída sanitizada. Manter a promoção real fora do ensaio.
4. Vincular cada observação a R11, informando quando foi reusada. No roteiro final, entregar os comandos exatos e os resultados esperados e observados.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P07, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_CONSOLIDADO/P07_RELATORIO.md` e `P07_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências.

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint consolidado, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal P07
```

Conferir o relatório, o checkpoint e o roteiro gerado. Aplicar o fechamento Git autorizado no Principal. Comunicar o resultado, a checagem principal, pendências e a próxima configuração indicada no despacho. Parar para retomada manual pelo operador.
