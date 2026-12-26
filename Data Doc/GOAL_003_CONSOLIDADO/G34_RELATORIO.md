# G34 · Revisão transversal de b18e1ca5

**Parcial.** 30 critérios conciliados com os responsáveis de G33. Dos 101 arquivos anteriores, 93 preservaram os hashes e oito mudaram. G33 segue parcial em R10, R21 e R24. A revisão comparou os hashes de d32d5867 e incorporou 13 referências adicionais, totalizando 114 entradas. A árvore dos produtos e pacotes coincide com a revisão anterior. As mudanças do verificador, da consolidação e da fixture de telemetria preservam os limites de execução local. A revisão encontrou informações vencidas no recibo de G34 sobre o catálogo e a projeção de G06. Atualizei ambas.

## Evidências e limites

- **Gate e fronteiras Forge/Core.** O Gate recusou a prova de outra base com a mesma árvore, a alteração do conteúdo preparado e a importação ambígua. As três dependências indiretas de conhecimento têm quatro fontes vigentes. Os hashes conferem com as revisões de P15 e com a árvore do candidato. O ensaio do Gate passou em cinco casos. O plano original de seis arquivos, recalculado em b18e1ca5, lista dez verificações e dez registros vigentes. Os alertas por dependência abrangem os catálogos dev e prod nas revisões 123 e 128 e a conciliação do motor de prompts dev na revisão 75. As fontes correspondem às entradas de entrega, Git e composição das APIs. A política mantém a exigência de conciliação global para promover.
- **Identidade e sigilo.** A projeção pública coincide com a de G33 e a revisão de P15. O teste do console passou em um caso com isolamento de escopo, supressão de anotações, expiração e recusa de exportação. O recebimento de contexto em P03 conserva os limites de atribuição do recibo original. O ensaio PostgreSQL de G33 verificou a identidade anterior à migração e o filtro de Cards.
- **Recuperação e entrega.** Permanecem as provas de falha parcial e repetição de P10, P11, P13 e G09, de seleção de agentes e restrições de fallback e da composição de dois repositórios alterados com um preservado. Conferir os limites por ID em checks e groups. Os quatro locks conferem. As versões locais verificadas foram Node 24.20.0, npm 11.19.0 e PostgreSQL 16.2.
- **Pendências.** P06 exige origem verificável para a conciliação histórica. P15 resolveu as 27 revisões de conhecimento. A telemetria nativa do Workspace continua indisponível na janela de G33. P16 mantém cinco seções parciais. R22 cobre 22 passos determinísticos e a avaliação assistida segue parcial. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.

## Reprodução

Rodar `python3 -B scripts/regression_matrix.py --check` e seguir o [roteiro](G34_COMO_TESTAR.md). Conferir no [recibo](G34_EVIDENCE.json) a seção reviewUpdate.impact para esta revisão. O campo impact da raiz documenta a rodada histórica. O digest depende da revisão Git. Para repetir o mesmo plano, usar a base b18e1ca5 indicada no [checkpoint](G34_CHECKPOINT.json) e o comando impact.command. Comparar os hashes de dependencySources e os cinco consumidores no teste de Gate. A publicação desta revisão pode ser localizada com `git log -1 -- "Data Doc/GOAL_003_CONSOLIDADO/G34_CHECKPOINT.json"`.

## Histórico até d32d5867

As referências ao vencimento de registros nas rodadas abaixo descrevem o estado anterior à conciliação de P15.

# G34 · Revisão dos riscos de integração após G33

## G34 · Revisão dos 30 critérios depois da conciliação de P14 a P16

Os 30 critérios de G34 foram conciliados com a rodada G33 atual. Todas as 91 entradas estáveis do corte anterior tiveram hashes conferidos. Os seis insumos divergentes são recibos e relatórios posteriores. O aceite local de R20 elevou a matriz integrada para 108/111. Restam R10, R21 e R24 na dependência forte de fechamento. G34 conserva o estado parcial por revisão.

O manifesto exige uma nova leitura dos responsáveis quando a regressão muda. Os três diagnósticos atuais são a lacuna de origem de P06, a revisão de KR e a janela OAM de P15 e a decisão conjunta de P16. Nenhum deles corresponde a uma das 30 provas locais reavaliadas pelo G34. A aprovação operacional segue fora desta etapa. O novo relatório do P15 comprova que os quatro catálogos e as projeções voltaram a conferir. A projeção tem 148 nós e 25 vistas, com as oito vistas de anexo preservadas. O foco de arquitetura verificou as 43 fontes, os dez ajustes de linha, 15 testes de projeção e 32 de topologia e catálogo. Os checks de Gate estão vinculados aos hashes de G34. Reuso da revisão de G34 após conferência de escopo. Decisões visuais e de provedores nas dispensas do operador foram mantidas.

Base `fa8fe0d011abba1388e18d3de45c565b075d6969`, candidato feature/G34. Consultar reviewUpdate no novo recibo. Registros das rodadas anteriores abaixo.


O manifesto conserva G34 parcial enquanto G33 aguarda R10, R20, R21 e R24. Os 30 critérios próprios têm prova no escopo declarado.

**G34 parcial por dependência de G33.** Os 30 critérios de G34 foram aceitos no escopo registrado. A reavaliação local cobriu as seis pendências da primeira revisão. A decisão não promove produtos.

## Retomada por delta

Base `main/8482d67b407b6f6171273eb63ec40e92c578b4c1`, branch feature/G34. O Git preserva a primeira revisão em `701dd67105162b36645f56182d6e04baae5150f3`. O recibo contém a avaliação anterior e os hashes que mudaram. Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção.

A revisão cruzou o despacho atual, o contrato de retomada, 24 fontes e a regressão integrada. Locks nativos conferidos no corte de G33. Os quatro runtimes migraram e passaram em lint, tipagem e build offline em série, com banco local descartável. As regressões iniciais, os testes pulados e as repetições por delta são visíveis no recibo de G33. A verificação negativa do executor e os metadados de ferramentas foram reavaliados pelo hash da revisão.

### Ambiente, migrações e compatibilidade

T37

A regressão isolada registrou oito bancos migrados, API, integração, lint, tipagem, web e os quatro builds. A reversão do override do Bridge resolveu as sete negativas inesperadas. Asserções do prefixo de Card e dos produtos sem identidade passaram em quatro séries de 5/5. A nova passagem de Core aceita somente as declarações de rotas e parâmetros do Next geradas no arquivo de ambiente.

### Transferência de contexto e leitura de Card

T35 · U11 · U14 · N12 · N14

G06 e G33 cobrem o isolamento SQL e a recusa de ferramentas fora da permissão. G30 e G32 revalidaram versão, histórico e autorização por Card. G24 e o delta de integração comprovaram recusa de ciclos, fronteiras e revisões vencidas. A falha em um requisito obrigatório preservou a execução incompleta e o progresso dos demais Cards.

### Fronteiras e decisão de integração

N04 · N06 · N09

A seleção do candidato avaliou quatro ambientes e dez comandos. A mesma revisão exige correção da fronteira nos consumidores. O lote crítico impediu ciclo, módulo indevido, alteração incompatível, recibo vencido e troca de conteúdo no índice. G08 e G07 sustentam a revalidação entre o planejamento e o Gate.

### Card, entrega e conciliação

T05 · T36 · T40 · T44 · N16 · N17

Os recibos G12, G16 e G25 vinculam a composição aos consumidores, dois repositórios alterados, um preservado, tags e manifesto. A jornada DEV recuperada em versão limpa cobriu aprovação e revogação. O contador de inferência é da decisão síncrona do Gate (G12). A decisão rejeita versão ou aprovação divergentes e a simulação acompanhou o mesmo candidato até a próxima baseline.

### Conciliação após interrupção

T15

G09 e tooling confirmaram replay do PostgreSQL, Git e OKE após rollback, tags divergentes, perda de confirmação e morte de processo após commit. Uma revisão e uma tag sobreviveram à repetição. R19 é uma recuperação independente, com journal de migração, bloqueio de concorrência e revalidação de hashes após 503.

### Orçamento, biblioteca e seleção

T27 · T28 · N19 · N21

G16, G18, G20 e G26 contribuíram com retomada com efeito único, restrições de contexto e recusa anterior ao envio. O lote atual confirmou a recusa a outro fornecedor, a outra conta e ao agente inelegível. A escolha por regra e a revisão de acesso preservaram a versão e o limite.

### Recibos focais da retomada

R04 · R05 · R07 · R09 · R11 · R13 · R16 · R17 · R19 · R22

A revalidação consultou o recibo real existente em P03, evitou nova execução e preservou a causa indeterminada de R04. O delta de R11 foi testado com a política e o Gate atuais. Reuso limitado às justificativas e entradas referenciadas na matriz.

## Impacto, segurança e limites do aceite

No candidato, a CLI leu seis entradas, reconheceu os quatro ambientes e selecionou dez comandos. O identificador de impacto é `b135b405e28fb1d860cbed01f89bb80c0dd2353ed3e851a57aa91ebc6353c6b1`. Em clone Git DEV isolado e limpo para essa seleção, as dez negativas e verificações focadas passaram em série. A identidade de cada entrada do escopo foi comparada antes de aceitar o resultado. Os testes da suíte de integração recusaram conteúdo em stage divergente do testado, edição da política e prova vencida. A atualização dos checks não ampliou a permissão do executor.

O plano marcou 10 fontes para revisão. A revisão de validade e o catálogo pertencem ao P15. O estado composto da integração continua parcial até decisão dos demais responsáveis. R22 registra a inspeção de cobertura existente, inclusive as seções incompletas. A confirmação da ocorrência assistida em P03 tem escopo histórico e não atesta consumo interno do modelo. A limitação de origem de P06, a condição externa de P14 e a conciliação de P16 continuam no consolidado.

O operador dispensou provas com provedor e intervenção pessoal até segunda ordem. O host local veda navegador. Cobertura focal em HTTP, API e fixtures, sem intervenção em instâncias. Não houve publicação de artefato em ambiente ou chamada de fornecedor. Arquivos locais no checkpoint. Para localizar o commit de encerramento, usar `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G34_CHECKPOINT.json"`. Próxima referência contratual G35, sob decisão da fila de retomada.

## Primeira revisão e preparação do laboratório

### Corte anterior

Base main 518473bc11643a85a1e9bbf6e93067cfc0470c92. Candidato feature/G34. Consultar o fechamento com `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G34_CHECKPOINT.json"`. Sem release, UI ou promoção. Arquivos e critérios no checkpoint. Hashes e tempos em G34_EVIDENCE.json.

Corrigido o executor de regressão. O snapshot inclui package-lock.json e pnpm-lock.yaml dos runtimes selecionados. O preflight recusa busca relativa antes do npm e outro npm em node_modules/.bin do aplicativo ou ancestral, pois o lint de workspace pode voltar ao pnpm recursivamente. É uma proteção de resolução de caminho, sem autenticação de pacotes. Wrappers alternativos podem ser recusados.

107 testes focais passaram em série. Dez critérios R com prova delimitada, vinte T/U/N bloqueados. P02 preserva a causa indeterminada. P03 é o run assistido arquivado, sem nova chamada. P07 e as negativas atuais vinculam o Gate à revisão testada. P15/R22 confirma cobertura estática, com cinco seções parciais. P06/R10 permanece parcial até conciliação histórica. Catálogo DEV, registros obsoletos e ausência de recibos OAM do cenário P15 seguem em R21. A recuperação isolada R19 supera o risco histórico de duplicação no cenário exercitado.

### Preparação histórica

Para repetir as fixtures a partir da raiz, use Bash em DEV sem privilégios. Defina NODE_BIN como diretório absoluto do Node 24.20.0 com npm 11.19.0 e PG16_BIN como diretório absoluto dos binários PostgreSQL 16 funcionais com ambiente limpo. Usamos 16.2 privado apenas em fixtures locais. A cópia temporária utilizada fica em /var/tmp/orbit-g34-IbYUoWz5 e pode expirar. Para reconstruir com binários equivalentes e cache npm ou acesso ao registro, execute

```bash
set -eo pipefail
: "${NODE_BIN:?}" "${PG16_BIN:?}"
DEV=$(mktemp -d /var/tmp/orbit-g34-XXXXXXXX)
ln -s "$PG16_BIN" "$DEV/bin"
git archive 518473bc11643a85a1e9bbf6e93067cfc0470c92 forge/app/package.json forge/app/package-lock.json forge/app/apps/web/package.json forge/app/apps/api packages/orbit-observability/sql/migrations tools/orbit/{credential-migration.postgres.test,p10-retention.postgres.test,p11-loss-recovery.postgres.test,pg16-test-bin}.mjs | tar -xf - -C "$DEV"
cd "$DEV/forge/app"
env PATH=$NODE_BIN:/usr/bin:/bin nice -n 16 timeout 110s npm ci --prefer-offline --ignore-scripts --no-audit --no-fund --maxsockets=2 --fetch-retries=1
cd "$DEV"
```

Execute os três comandos de Forge isolado do roteiro nessa mesma sessão. Para usar a cópia já preparada, defina DEV com o caminho temporário acima, NODE_BIN com a versão indicada e entre em "$DEV". O primeiro ensaio de R17 exigiu incluir as migrações do mesmo commit, já contempladas acima. Nenhuma instalação no checkout. Sem banco de produto.

### Pendências da primeira leitura, reavaliadas acima

- T37 — Ambiente focal recuperado. Faltam API completa, lint, build e e2e por runtime. G33 deve usar npm nativo, PG16 e dependências limpas em DEV, um runtime por vez.
- T35 U11 U14 N12 N14 — MCP e transporte têm negativas. Faltam injeção em Card, histórico WCX, ACL entre demandas, concorrência e falha parcial. G06/G24/G30/G32 devem exercitar dois atores e revisões concorrentes sem fechamento indevido.
- N04 N06 N09 — Ciclo já recusado em Core 506 histórico. P07 cobre impacto, mas faltam decisão de destino e bloqueio contínuo. G07/G08 devem rejeitar regra de produto no Core, ciclos e API incompatível no pipeline.
- T05 T36 T40 T44 N16 N17 — Gate local rejeita prova obsoleta. Faltam jornada completa, composição multi-repo e versão observada. G12/G16/G25 devem testar dois repositórios alterados e um intacto, promoção simulada com hash e contador zero, recusa sem prova.
- T15 — Recuperação OAM e de cadernos não comprova outbox SQL, Git e índice. G09 deve interromper entre destinos e comparar versões, tags e estado do painel após replay.
- T27 T28 N19 N21 — O run P03 não comprova seleção determinística, ACL da biblioteca ou limites de transferência. G16/G18/G20/G26 devem simular fornecedor proibido, erro transitório, limite de tentativas e retomada sem efeitos duplicados.
