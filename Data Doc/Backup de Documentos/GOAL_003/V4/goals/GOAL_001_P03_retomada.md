# GOAL 001.P03 — [Execução] Validar o caminho assistido após P02

**Modelo de execução: GPT-6 Luna (gpt-6-luna) | Esforço: High | Standard.**  
**Justificativa:** Inspeção determinística de recibo e uma leitura assistida autorizada, se necessária.  
**Dependências fortes:** P02.  
**Dependências de revisão:** nenhuma.  
**Perfil ativo:** agents/automacao.md — sem spawn.  
**Escalonamento somente sob aprovação:** GPT-6.2 Sol / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 V4. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P03. Não solicitar leitura integral do GOAL 001.

Skills:
- skills/orbita-retomada/SKILL.md
- skills/orbita-context/SKILL.md
- skills/orbita-evidence/SKILL.md
- skills/orbita-observability/SKILL.md
- skills/orbita-security/SKILL.md

## Implementação / verificação
Verifique se já existe prova completa. Se necessário, faça uma única revisão autorizada e somente leitura pelo Workspace → Forge, com orçamento limitado, chave idempotente nova e o cartão 9b71b4ff-7bb9-4392-aa81-afa9ba10aae8 se ainda compatível. Solicite context.describe e knowledge.search com consulta curta válida. Use node tools/orbit/cli.mjs architecture-run inspect --run-id UUID --actor-bootstrap --assisted. Confirme no mesmo run autorização, emissão por capacidade, agente, modelo, orçamento, uso, escopo e OAM. Preserve o recibo anterior. Separe emissão, entrega e consumo. Não force falha ou escalonamento. Registre o que ficou sem prova.

A revisão assistida exige autorização específica, orçamento limitado e ambiente comprovadamente apropriado. Se não houver permissão ou credencial, não invocar IA externa. Buscar recibo já válido; se faltar, registrar bloqueio e teste local distinto, sem declarar operação real validada.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem push, descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R05 | Inspecionar o mesmo run assistido Workspace → Forge | Autorização, capacidades, agente, modelo, orçamento, uso, escopo e OAM correlacionados; emissão, entrega e consumo distintos. Prova real somente quando autorizada. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P03, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_MODULAR_V4/P03_RELATORIO.md` e `P03_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal P03
```
O script valida o checkpoint declarado, gera `P03_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é P04 — GPT-6.2 Sol (gpt-6.2-sol) / Medium / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6 Luna | Esforço: High | Standard.**
