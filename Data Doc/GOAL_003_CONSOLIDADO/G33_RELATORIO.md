# G33 · Regressão integrada e evidências finais em DEV

**G33 validado em 26/12/2026.** Os 49 responsáveis sustentam 110 critérios e G33 verificou T37. A matriz registra 111 de 111 aceites no escopo de desenvolvimento. G34 e G35 permanecem parciais. O encerramento do GOAL 003 e a promoção dependem de decisões próprias.

[Como testar](G33_COMO_TESTAR.md) · [Recibo](G33_EVIDENCE.json) · [Checkpoint](G33_CHECKPOINT.json)

## Decisão e origem

O primeiro `python3 -B scripts/regression_matrix.py --check` recusou o inventário anterior. Mudaram os checkpoints de P06, P15 e P16, além dos hashes de entradas referenciadas por outros responsáveis. Das 252 entradas de G33, 242 continuaram iguais. Os dez deltas estão em `deltaReview.priorInputs.delta`. O verificador compara agora 293 hashes. Os 111 critérios distribuem-se em 3 B, 24 R, 48 T, 14 U e 22 N. O único critério sem titular anterior é T37.

O cruzamento por responsável compara os hashes atuais com a revisão de cada recibo. Diferenças acumuladas permanecem em `inventory.sources`. O delta desta retomada inclui a alteração do Principal para Astra, o checkpoint reconciliado de P06, o código e o teste do reconciliador de P16 e as capturas opcionais em dois testes. Por exemplo, o recibo original de P07 tem 12 entradas diferentes. R11 usa os cenários renovados de P16 para comprovar o consumo atual. Os recibos que não têm lista de entradas valem somente para os testes documentados na origem.

| Critério | Fundamentação |
|---|---|
| R10 | A referência histórica comum a P06 e P07 foi reproduzida. Os 29 grupos têm identificadores distintos, com 24 nomes de símbolo e quatro candidatos de relocação. Consulte P06_CONCILIACAO.md, P06_REPRODUCAO.json e P06_VERIFICACAO.json. |
| R11 | P07 mantém a observação histórica. Os dois ensaios de P16 confirmam cinco consumidores no mesmo digest por cenário, caso seguro aprovado e importação ambígua bloqueada. |
| R21 | P15 tem 162 entradas íntegras. Cinco pacotes, quatro catálogos com 70 regras, 32 registros atuais e oito diagramas nas 25 visões. Leitura das quatro fontes e verificação isolada das nove relações. PSR global segue sem aprovação. |
| R22 | P15 e P16 preservam a execução determinística de 22 passos, com vínculos verificados. Ramo assistido parcial. |
| R23 | P16 conciliou os 13 itens do quadro de aceite, o relatório e a matriz com 67 seções e 104 subrequisitos validados. |
| R24 | P16 encerrou o GOAL 001 em DEV com os vínculos atuais e uma síntese de oito linhas. Provedores reais dispensados, sem promoção. |
| T37 | Migrações, testes, integração, typecheck, lint, build e Core nos recibos de G33 com correções focadas. Árvores preservadas. E2E em Chromium local, PostgreSQL e Git de laboratório. As restrições externas continuam vigentes. |

R10 mudou de estado junto com R21 e R24. O inventário de P06 conserva as 29 ocorrências. Cinco nomes aparecem duas vezes, portanto a contagem usa o identificador do grupo e a referência original, verificada também em P07 e P16. Os 56 testes funcionais anteriores não foram recontados como testes desta rodada. Em P15 a fonte nativa voltou a responder com 190 migrações aplicadas. Houve tráfego em sete das nove relações. As nove passaram em banco de laboratório.

## Jornada verificada

1. Na biblioteca da jornada foram avaliados oito perfis. A escolha automática propôs um responsável e dois revisores. A confirmação, o designer, o histórico, o foco e a prévia funcionaram sem editar a descrição humana.
2. O novo teste de navegador filtra por tag, confirma a equipe e abre o Card C em Negócio. Aplica estrutura e critérios, confirma os requisitos e revisa quatro propostas em Desenvolvimento. A revisão 2 recebeu seis decisões de autoria. A primeira aprovação da jornada foi recusada por dependência vencida. A fixture atualizou a referência somente no banco privado.
3. O executor determinístico de teste recebeu uma tentativa. A perspectiva Execução exibiu os três resultados de implementação, comportamento funcional e compatibilidade. A verificação comparou a revisão, a identidade da tentativa e o hash do contexto com o histórico. A execução foi `4961fd21-ecb1-4b96-9db0-24b902640f6f`. A primeira versão do teste esperava HTTP 200 no login. Foi ajustada para verificar o redirecionamento 303 antes das respostas 200.
4. Os testes de G24 a G26 e o ensaio de P16 cobrem dependências, concorrência, branch lógica, candidato, composição e aprovação independente. Em P16, homologação e réplica receberam o artefato `bbb7e49184b218f7cfbd68a3f726fbb966ede2ba16e1fae6204e18b968e33265`. Sete recusas incluíram destino real, repetição e alteração posterior à homologação.
5. O monitor acompanhou a execução `2a60dd7f-1bda-417a-9082-194c244503dd` por 21 eventos, incluindo três restaurações, recuperação do cursor, duas conciliações, atualização da projeção e próximo contexto. A interface abriu o Atlas a 360 px. As consultas de conhecimento e a edição no portal têm prova em P15 e P16. Os identificadores de WCX, monitor e promoção pertencem a ensaios distintos. Os 22 passos de ponta a ponta do GOAL 001 conservam a execução `0880cec8-2c18-4327-8d2d-e839ce05856c`.

### Evidência visual do laboratório

- [Biblioteca e seleção automática](G33_BIBLIOTECA.png)
- [Revisão de design](G33_DESIGNER.png)
- [Cards e ordem da jornada](G33_JORNADA.png)
- [Aceite em Desenvolvimento](G33_WCX.png)
- [Validações na perspectiva Execução](G33_VALIDACAO.png)
- [Composição de homologação no laboratório](G33_GRG.png)
- [Atlas a 360 px](G33_ATLAS.png)

## T37 e economia de recursos

O Node 24.20.0 encontrou npm 11.19.0 nativo nos caminhos dos quatro runtimes. O verificador aceitou PostgreSQL 16.2. A árvore de cada app, a de packages e a configuração de produtos estão idênticas às de b18e1ca5. Os identificadores Git completos estão em `T37.unchangedGitTrees`. A compatibilidade de plugins passou nos quatro runtimes. A análise de impacto dos três arquivos de teste selecionou as três suítes e a compatibilidade, sem arquivos desconhecidos nem comportamentos sem classificação.

O recibo T37 mantém as oito preparações de esquema, os quatro builds e os resultados individuais. A primeira tentativa da unidade do Forge falhou com a configuração do Bridge. A suíte corrigida registrou dez aprovações. As diferenças de identidade nos testes Git tiveram cinco aprovações por runtime após a correção. O Core passou na nova verificação de nove casos. A primeira rodada de tooling falhou em dez casos, reavaliados em origem limpa e por testes focados. A rodada da jornada de b18e1ca5 teve uma falha no carregamento TypeScript, seguida de aprovação com TSX. As falhas iniciais e os casos pulados continuam identificados. P16 passou nas verificações de evolução, telemetria, impacto e portal. Os quatro cenários de navegador anteriormente dispensados em G33 têm agora evidência automatizada entre P16 e esta rodada.

Nesta revisão passaram 37 testes Python e cinco testes Node. Biblioteca e console levaram 40,47 s, com pico de 466.640 KiB de RSS. WCX levou 7.75 s. As suítes foram serializadas em um núcleo. A captura é opcional e só grava quando o operador define `ORBIT_TEST_CAPTURE_DIR`. Não houve instalação, reinício, migração em banco de produto nem inferência externa para as fixtures. Não há medição de tokens faturados da sessão.

## Reprodução

Use a raiz do checkout da revisão publicada, Node e npm nativos, Chromium instalado para Playwright e PostgreSQL 16 apontado por `ORBIT_TEST_PG16_BIN`. Para checar o recibo sem iniciar laboratório, execute o primeiro comando. Os demais renovam as provas de interface em bancos privados.

```bash
python3 -B scripts/regression_matrix.py --check
export ORBIT_TEST_RUNTIME=dev
export ORBIT_TEST_CAPTURE_DIR="$(mktemp -d)"
node --test --test-concurrency=1 tools/orbit/agent-library-ui.test.mjs tools/orbit/architecture-console.test.mjs tools/orbit/card-authoring-ui.test.mjs
node scripts/verify-plugin-compatibility.mjs
```

Para reproduzir os resultados históricos completos, use o checkout DEV descartável da revisão de origem indicada em T37 e o npm nativo de cada app. Aponte também `ORBIT_TEST_PG_NATIVE_BIN` para PostgreSQL 16. Rode `node tools/orbit/cli.mjs regression --run --runtime dev` e depois substitua o runtime por `prod`, `gastro-oceanica` e `rumo`, em série, sem configuração de instância. Aqui `prod` identifica o código Workspace no laboratório privado. Em cada raiz de aplicação use `npm run build`. Após Forge aprovado, confira a faixa Core com `node tools/orbit/cli.mjs regression --run --only core`. Preserve os recibos retificados e os comandos registrados em T37. Não somar filtros sobrepostos.

## Limites e continuidade

As provas usam dados sintéticos e infraestrutura de laboratório. A dispensa do operador abrange provedores reais e intervenções pessoais, registradas como `not_run`. A variante assistida integral continua parcial. O inventário de P16 ainda recusa a promoção real por falta de observação do supervisor e da versão estável, transição de controle pendente, estabilidade do ACM e dependência da Alexa em IA sem registro na Gastro Oceânica. P15 registrou 14 divergências de responsabilidade no PSR.

Base main em `6e91046f`. A revisão parcial de G33 em `b18e1ca5` preserva o inventário anterior, os comandos, as falhas iniciais e as respectivas correções. P06 em `c6a43b38`, P07 em `5ae4b6e1`, P15 em `6bac3089` e P16 em `6e91046f`. Localize o fechamento com `git log -1 --oneline -- "Data Doc/GOAL_003_CONSOLIDADO/G33_CHECKPOINT.json"`.

## Arquivos desta etapa

- `Data Doc/GOAL_003_CONSOLIDADO/G33_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_RELATORIO.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/PROGRESS.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_ATLAS.png`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_BIBLIOTECA.png`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_DESIGNER.png`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_GRG.png`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_JORNADA.png`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_VALIDACAO.png`
- `Data Doc/GOAL_003_CONSOLIDADO/G33_WCX.png`
- `tools/orbit/agent-library-ui.test.mjs`
- `tools/orbit/architecture-console.test.mjs`
- `tools/orbit/card-authoring-ui.test.mjs`
