# GOAL 001.P06 — [Execução] Revisar os grupos de identidade visual

**Modelo de execução: GPT-6.1 Terra (gpt-6.1-terra) | Esforço: High | Standard.**
**Justificativa:** Reconciliação de grupos históricos, por scripts e revisão semântica delimitada, não redesign.
**Dependências fortes:** P05.
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/revisao.md — sem spawn.
**Escalonamento somente sob aprovação:** GPT-6.2 Sol / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 consolidado. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P06. Não solicitar leitura integral do GOAL 001.

Skills:
- skills/orbita-retomada/SKILL.md
- skills/orbita-reverse-engineering/SKILL.md
- skills/orbita-evidence/SKILL.md
- skills/orbita-docs/SKILL.md

## Retomada consolidada

A reconstrução de R10 usa como referências o baseline Git, a matriz, os recibos disponíveis, as cópias projetadas e os deltas da revisão atual. Consultar P06_RECONSTRUCAO.json, P06_FONTES_COMPLEMENTARES.json, P06_HASH_HISTORICO.json e P06_TESTES_RUNTIME.json no histórico. O Diff Analyzer encontrou 29 grupos e quatro candidatos. O hash completo do evento histórico divergiu. As buscas no Git e na sessão e as nove verificações de cada runtime já têm recibos. Reabrir essas buscas apenas diante de nova fonte.

Produzir a tabela dos 29 grupos reconstruídos com links de arquivo e linha, símbolos, origem e destino, vínculos reais de importação e injeção, contratos, impacto, teste pertinente ou lacuna específica, decisão justificada e deltas posteriores. Para os quatro candidatos, rastrear rotas, autorização, contexto do receptor e dependências. Registrar no relatório o grau de confiança de cada correspondência e a origem do recorte. Admitir decisão de revisão pendente conforme R10. Marcar a reprodução histórica exata como indeterminada quando faltar prova. P15, G33 e G35 devem conservar a limitação e a condição de encerramento. O avanço de P07 usa o inventário reconstruído. A aprovação de R10 requer revisão individual rastreável.

Reaproveitar o resultado parcial em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P06_CHECKPOINT.json`. Verificar os hashes das entradas atuais e trabalhar primeiro nas pendências.

Consultar os recibos históricos em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/`. Aplicar esse prefixo também às referências internas da pasta antiga.

## Implementação / verificação
Recupere o recorte original de identidade visual a partir da matriz e de GOAL_001_DIFF_RELOCATION_EVIDENCE.json. Reconte os 29 grupos e quatro candidatos históricos a relocação. Para cada grupo registre símbolos, origem, destino, impacto, contratos, testes e decisão. Separe mudanças posteriores. Não altere a interface nem presuma equivalência por nome ou hash. Aceite com todos os grupos rastreados, inclusive os que exigem revisão.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R10 | Recontar 29 grupos e quatro candidatos históricos de relocação | Todos rastreados por símbolos, origem/destino, contrato, teste, impacto e decisão; deltas posteriores separados. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P06, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_CONSOLIDADO/P06_RELATORIO.md` e `P06_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências.

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint consolidado, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal P06
```

Conferir o relatório, o checkpoint e o roteiro gerado. Aplicar o fechamento Git autorizado no Principal. Comunicar o resultado, a checagem principal, pendências e a próxima configuração indicada no despacho. Parar para retomada manual pelo operador.
