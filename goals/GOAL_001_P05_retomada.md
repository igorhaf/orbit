# GOAL 001.P05 — [Execução] Analisar efeitos e contratos

**Modelo de execução: GPT-6.2 Sol (gpt-6.2-sol) | Esforço: High | Standard.**  
**Justificativa:** Efeitos e contratos dinâmicos exigem raciocínio semântico e testes controlados.  
**Dependências fortes:** P04.  
**Dependências de revisão:** nenhuma.  
**Perfil ativo:** agents/contratos.md — sem spawn.  
**Escalonamento somente sob aprovação:** GPT-6.3 Astra / Medium.

## Entrada
Este arquivo integra a trilha de retomada do GOAL 001 no programa GOAL 003 V4. Confirmar configuração manual antes de executar. Respeitar o AGENTS.md do projeto, AGENTS.md do pacote e a skill de retomada; rodar exclusivamente este bloco. Referência: `referencias/GOAL_001_PROMPTS_RETOMADA_FONTE.md`, seção P05. Não solicitar leitura integral do GOAL 001.

Skills:
- skills/orbita-retomada/SKILL.md
- skills/orbita-contracts/SKILL.md
- skills/orbita-reverse-engineering/SKILL.md
- skills/orbita-evidence/SKILL.md

## Implementação / verificação
Parta de GOAL_001_DIFF_INITIALIZATION_EVIDENCE.json e GOAL_001_DIFF_MULTI_NAMESPACE_EVIDENCE.json. Trate ordem e efeitos da inicialização, acessos e chamadas dinâmicas, receptores, namespaces acima dos limites e contratos em execução. Use análise estática e testes de comportamento em fixtures controladas. Aceite quando mudanças de comportamento forem detectadas e incertezas forem encaminhadas à revisão sem promoção automática.

Priorizar CLI local, OKE e testes focados. Antes de alterar, comprovar que o requisito ainda está pendente no HEAD e working tree atuais. Reusar evidências válidas; corrigir só o delta comprovado. Sem push, descarte, interrupção de serviço real, inspeção visual nesta trilha, exposição de segredos ou efeitos externos. Consultas autorizadas sem efeito material e provas isoladas apenas conforme o bloco. Se houver atualização de código compartilhado, seguir caminho oficial de versão, catálogo, projeções, DSR e conciliação.

## Testes e critérios de aceite

| ID | Cenário | Resultado esperado |
|---|---|---|
| R08 | Comparar inicialização, efeitos, chamadas dinâmicas e receptores | Mudança de comportamento detectada em fixtures controladas. |
| R09 | Testar múltiplos namespaces e contratos além de limites | Incerteza explicitada; encaminhar revisão sem promoção automática. |

**Como testar:** usar os comandos, fixtures e recibos concretos acima; confirmar comandos no repo. Testes de UI quando pertinentes são funcionais automatizados, sem inspeção visual manual nesta trilha. Informar pré-condição, comando, expectativa e resultado, distinguindo real, fixture, simulado, análise estática e não executado. Nenhum PASS inventado.

## Documentação e retorno
Atualizar `Data Doc/PROGRESS.md` com P05, matriz `GOAL_001_COVERAGE_MATRIX.json`, base de conhecimento e cobertura, e relatórios conforme impacto; preservar histórico. Salvar `Data Doc/GOAL_003_MODULAR_V4/P05_RELATORIO.md` e `P05_CHECKPOINT.json` conforme schema. Documentar alteração, decisões, regras de negócio, impacto, testes, resultados, pendências, limitações e Git/ref, evidência sanitizada e tipo de prova. Indicar todos os arquivos criados ou atualizados. Se bloqueado/parcial, indicar causa, escopo afetado, condição exata de retomada; permitir despacho dos independentes. Até 15 linhas de retorno. Não fechar GOAL 001 fora de P16.

## Checkpoint e verificação pelo operador (obrigatórios)

Além das provas executadas, preencher `verification` no checkpoint conforme `roadmap/checkpoint.schema.json`: para cada comportamento alterado indicar **modo**, título, URL/rota/menu ou comando real, pré-condições, passos numerados reproduzíveis, resultado esperado, resultado observado (ou não executado), estado e referência de evidência, com vínculo aos critérios. Incluir instruções de teste manual/visual quando a interface existir e for autorizada; se não existir, indicar como checar por CLI/API e limitação. Na retomada P não inspecionar UI manualmente nem produzir efeitos reais; oferecer checagem read-only/funcional autorizada, fixture ou indicação de bloqueio. Não inventar rota, comando, PASS ou tela. Atualizar Data Doc/ e checkpoint antes de gerar o handoff. Para cada cenário, possibilitar ao operador checar com segurança o resultado em DEV ou por leitura de evidências. 

## PARADA OBRIGATÓRIA — despacho direto e retomada

Após salvar relatório e checkpoint V4, executar, no pacote:
```bash
python3 scripts/dispatch.py finish --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V4" --goal P05
```
O script valida o checkpoint declarado, gera `P05_COMO_TESTAR.md` e `DESPACHO_ATUAL.json` com próximo Goal **realmente elegível**, ID/versão exata do modelo, esforço, velocidade e arquivo. A prioridade nominal prevista é P06 — GPT-6.1 Terra (gpt-6.1-terra) / High / Standard, não autorização. Mostrar o resultado e o link/caminho do roteiro, com pelo menos a checagem principal (ação, resultado esperado, resultado observado). Se houver bloqueio/erro, não mascará-lo. **PARAR** e pedir ao operador seleção da configuração indicada e retomada ("continuar"/despausar). Não iniciar outra etapa. Não exigir uma troca intermediária para Luna; o próximo modelo continuará o Principal somente para ler despacho e validar a autorização. Se o cliente não expuser modelo efetivo, retomada é atestado manual do operador, não detecção automática. Se houver divergência, não executar.
 
**Modelo desta etapa: GPT-6.2 Sol | Esforço: High | Standard.**
