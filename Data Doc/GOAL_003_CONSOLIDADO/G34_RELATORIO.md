# G34 · Revisão crítica da regressão em 96b28297

**G34 validado em DEV.** Os 30 critérios críticos conferem com os responsáveis e a matriz de G33. O único bloqueio formal de G34 era a pendência de R10, R21 e R24 na regressão. Os três têm aceite no corte de 96b28297.

[Checkpoint](G34_CHECKPOINT.json) · [Como testar](G34_COMO_TESTAR.md) · [Resultado visual do WCX em G33](G33_VALIDACAO.png)

## O que mudou

Dos 114 registros de entrada anteriores, 105 conservaram o hash. Mudaram oito documentos de G33, P06, P15 e P16 e o teste do console. O novo recibo normaliza caminhos repetidos e vincula 144 arquivos. Nenhuma árvore dos produtos ou pacotes mudou desde a revisão anterior. O resultado de R22 agora registra 67 seções, 104 subrequisitos e 22 passos da execução determinística. A referência de R10 coincide em P06, P07 e no reconciliador.

O npm nativo 11.19.0, Node 24.20.0 e PostgreSQL 16.2 foram conferidos. A primeira comparação encontrou duas versões divergentes e dois pacotes necessários ausentes no Forge local. A verificação física identificou seis links inesperados, incluindo os dois pacotes com versão diferente, e as mesmas duas ausências. O registro de instalação do npm sozinho ocultava a troca de versões.

A nova ferramenta de engenharia compara o lock de origem, os manifestos, a resolução física e os metadados npm sem executar os pacotes. Recusou o Forge local. O Forge isolado, Workspace, Gastro Oceânica e Rumo tiveram 732 correspondências e dois vínculos internos cada. Os 105 opcionais ausentes por instalação ficaram fora da contagem. A ferramenta não atesta cada byte do conteúdo instalado. Nenhuma dependência ou serviço do host foi alterado.

## Decisões por risco

- **Gate e composição.** Os cinco testes isolados passaram em 2,76 s, com pico de 127.688 KiB. Os cinco consumidores compartilharam o mesmo digest dentro de cada cenário. O Gate recusou uma base diferente com árvore idêntica, conteúdo trocado e importação incerta. O plano histórico de seis arquivos coincide com o PCE e indica dez verificações e três revisões indiretas com quatro fontes atuais. Esses arquivos já estavam versionados e foram recusados como novo candidato.
- **Ferramentas.** O impacto dos dois arquivos novos selecionou compatibilidade e três testes de instalação. Ambos os controles passaram. A prévia consultiva de valor identificou destino de engenharia e manteve o estado bloqueado por falta de ADR revisado e recibos de entrega anexados. Conforme G07, a exigência de ADR na integração de ferramentas isoladas se aplica quando o candidato inclui o ADR. Não houve aprovação independente, alteração em Core ou Forge, nem promoção.
- **Autorização e recuperação.** G33 vinculou seis decisões de autoria, uma tentativa e três validações no WCX. A revogação do monitor, o bloqueio de dependência vencida e a recuperação de 21 eventos têm provas separadas. Permanecem válidas as negativas de fronteira, ACL, concorrência, falha parcial e fornecedor, o replay de G09, as provas de perda e recuperação de P11 e o transporte sintético de P13. Em P03 o uso por ferramenta e a entrega ao modelo permanecem desconhecidos.
- **Versão e telemetria.** G25 cobriu dois repositórios alterados e um preservado. P16 confirmou o mesmo artefato em homologação e réplica privadas. G33 observou cinco componentes revalidados e dois reutilizados por destino, com zero chamadas adicionais na janela síncrona. As medições do processo não foram atribuídas a um Card. Os IDs de execução seguem separados.

## Limites e reprodução

O resultado não autoriza promoção. Persistem quatro impedimentos no inventário de DEV. O ramo assistido permanece parcial. A dispensa do operador abrange provedores reais e intervenção pessoal. Faltam observação da versão estável e do supervisor, transferência de autoridade do controle e estabilidade do ACM. Na Gastro Oceânica, a Alexa está registrada e desativada, com dependência de IA ausente. A decisão do contrato pertence ao produto conforme G12. A revisão manteve a restrição de IA e a recusa do inventário.

Na raiz da revisão de G34, execute `python3 -B scripts/regression_matrix.py --check` e `node --test --test-concurrency=1 tools/orbit/check-regression-lock.test.mjs`. Para repetir o Gate a partir da base avaliada, use uma cópia DEV descartável com `FORGE_ISOLADO` apontando para o diretório forge/app previamente instalado pelo lock. O primeiro recorte, com apenas a pasta Git de Core, não carregou o módulo de conhecimento. O comando abaixo inclui os pacotes necessários.

```bash
set -eu
node tools/orbit/check-regression-lock.mjs forge/app "$FORGE_ISOLADO"
cut=$(mktemp -d)
git archive 96b28297 tools/orbit packages forge/app/package.json forge/app/package-lock.json | tar -xf - -C "$cut"
cd "$cut"
NODE_PATH="$FORGE_ISOLADO/node_modules" nice -n 17 taskset -c 0 node --max-old-space-size=384 --test --test-concurrency=1 tools/orbit/integration-gate.test.mjs
```

Base main em `96b28297`. O [recibo](G34_EVIDENCE.json) identifica o corte anterior de G34 em `7c2c421b`, com os hashes de relatório, checkpoint e evidências. A publicação atual pode ser localizada com `git log -1 --oneline -- "Data Doc/GOAL_003_CONSOLIDADO/G34_CHECKPOINT.json"`.

## Arquivos

- `Data Doc/GOAL_003_CONSOLIDADO/G34_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G34_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G34_RELATORIO.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G34_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/PROGRESS.md`
- `tools/orbit/check-regression-lock.mjs`
- `tools/orbit/check-regression-lock.test.mjs`
