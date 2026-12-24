# GOAL 001.P14 — [Execução] Verificar Rumo e OLX

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**
**Justificativa:** Reusar health-checks e fixtures de expiração; sem login automatizado.
**Dependências fortes:** P01.
**Dependências de revisão:** nenhuma.
**Perfil ativo:** agents/automacao.md — sem spawn.
**Escalonamento somente sob aprovação:** GPT-6.2 Sol / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 consolidado. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P14. Não solicitar leitura integral do GOAL 001.

Skills:
- skills/orbita-retomada/SKILL.md
- skills/orbita-observability/SKILL.md
- skills/orbita-security/SKILL.md
- skills/orbita-evidence/SKILL.md

## Retomada consolidada

Consultar a fonte nativa OAM do Rumo na janela pertinente e correlacionar olx_session_check com o estado de sessão exposto por leitura autorizada. Reusar as provas de expiração. Janela vazia implica estado desconhecido. Respeitar autorização e privacidade na verificação da sessão.

Reaproveitar o resultado parcial em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P14_CHECKPOINT.json`. Verificar os hashes das entradas atuais e trabalhar primeiro nas pendências.

- A janela OAM não contém evento de integração OLX e a leitura bootstrap disponível não expõe o estado da sessão do ator. O inventário de sessão encontrado é histórico. Condição de retomada registrada: Obter evento atual `olx_session_check` no OAM ou leitura read-only autorizada do estado de sessão Rumo. Quando houver autenticação humana, concluir o acesso no fluxo normal e retomar com consulta read-only autorizada.

Consultar os recibos históricos em `Data Doc/Backup de Documentos/GOAL_003/V4/recibos/`. Aplicar esse prefixo também às referências internas da pasta antiga.

## Implementação / verificação
Verifique a saúde da integração OLX no Rumo por operação autorizada de leitura. Confira correlação no OAM, validade da sessão e alerta de expiração. Teste expiração em fixture sem invalidar sessão existente. Não publique anúncios, envie mensagens, exporte cookies ou automatize CAPTCHA e segundo fator. Se exigir autenticação humana, registre o ponto de retomada e conclua as verificações locais. Diferencie recibos reais de simulações.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R20 | Verificar saúde OLX por leitura autorizada e expiração por fixture | Sessão, expiração e OAM correlacionados; sem publicação, mensagens, cookies, CAPTCHA ou 2FA automatizado. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P14, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_CONSOLIDADO/P14_RELATORIO.md` e `P14_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências.

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint consolidado, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "Data Doc/GOAL_003_CONSOLIDADO" --goal P14
```

Conferir o relatório, o checkpoint e o roteiro gerado. Aplicar o fechamento Git autorizado no Principal. Comunicar o resultado, a checagem principal, pendências e a próxima configuração indicada no despacho. Parar para retomada manual pelo operador.
