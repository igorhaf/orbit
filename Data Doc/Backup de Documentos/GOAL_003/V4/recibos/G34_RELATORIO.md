# G34 — Revisão transversal parcial

Baseline main `57d4646122bbed86c6fe5dc8f35795611a4fde65`. Revisão limitada aos 30 riscos do manifesto. Conferidos SHA256 do recibo, igualdade das etapas e 38 logs do G33. Das 39 etapas, 26 passaram, 12 falharam e uma ficou bloqueada. O extrato Core em G34_EVIDENCE.json mantém os números originais. O novo executor altera o snapshot e impede reutilização integral daquele resultado.

## Correção local

O lint do Forge usa npm com -w. O atalho para pnpm voltou a chamar o lint da raiz no G33. A faixa products agora verifica o caminho real e a declaração bin do pacote npm antes de preparar PostgreSQL. Ausência ou wrapper desconhecido gera bloqueio explícito. A proteção reconhece a instalação convencional com npm apontando para bin/npm-cli.js. Outros lançadores, inclusive wrappers legítimos, podem ser recusados. A verificação de layout não autentica o pacote nem limita todos os subprocessos. O fluxo com npm instalado não foi executado. As dependências locais do Forge têm marcadores .modules.yaml do pnpm e precisam de ambiente limpo para nova validação. Arquivos locais preservados.

Em fixtures temporárias, 6/6 testes do executor em 364 ms e 11/11 do Diff Analyzer em 4619 ms, serialmente, com timeout. Comandos no roteiro. Sem mudança de produto, UI, promoção, credenciais ou regra de negócio. As provas anteriores permanecem históricas. O caso R19 exige recuperação transacional e validação isolada das projeções do Core. Alterar a migração sem essa prova traz risco aos dados. Nenhuma promoção aprovada.

## Riscos e próximos controles

- **T37** — O npm nativo está ausente e tooling exige PG16. O Forge tem dependências locais alteradas pelo pnpm. Faltam API, lint, build e e2e completos. Restabelecer dependências do lock aprovado em DEV isolado, npm nativo e PG16. Validar um runtime por vez.
- **R07 R09** — 11/11 nas fixtures de caminhos ambíguos, alias externo, ciclos, namespaces e limites de leitura. Conferir que a ambiguidade continua pendente de revisão.
- **R04** — Core 198, 201, 206, 209 e 212 comprovam orçamento, escopo, recusa e sigilo. P02 conserva causa histórica indeterminada. Conferir os identificadores no extrato Core e P02_RELATORIO.md.
- **T35 U11 U14 N12 N14** — Core 393, 407 e 457–460 cobrem identidade e escopo. Faltam injeção em Card, histórico WCX, ACL entre demandas, concorrência e falha parcial da jornada. Exigir testes G06/G24/G30/G32 de duas identidades e revisões concorrentes, sem fechamento indevido.
- **N04 N06 N09 R11** — Core 506 rejeita ciclo de plugin. Falta provar decisão de destino, impacto nos cinco consumidores e bloqueio contínuo no pipeline. Confrontar a mesma revisão nos cinco consumidores de P07 e as negativas de G07/G08.
- **T05 T40 T44 N16 N17 T36** — G33 tem ok=false. Não há manifesto da jornada com hashes, seleção de repositórios e gate de promoção comprovado. Exigir G12/G16/G25 com dois repos alterados e um intacto, rejeição de prova ausente, contador de inferência e versão observada.
- **T15 R16 R17** — Migrações passaram. Falta comprovar outbox entre SQL, Git e índice, expiração, deduplicação, saturação e falha dupla. Usar banco descartável em P10/P11/G09 e comparar efeitos após replay e perda de diário.
- **T27 T28 N19 N21 R05** — Falta correlacionar o mesmo run autorizado entre Workspace e Forge. Não há prova de seleção, ACL da biblioteca, limite de tentativas ou recusa de transferência. Exigir P03 autorizado e fixtures G16/G18/G20/G26 com fornecedor proibido e falha transitória.
- **R13 R22** — P08 evidencia atribuição em fixture. Mudaram lock e versão do Core. P15 registra 22 passos, cinco seções parciais e OAM sem eventos. Não há nova correlação integral. Revalidar sobreposição no mesmo ambiente e comparar o run de P15 com recibos OAM correspondentes.
- **R19** — P13 e fonte do Core confirmam COMMIT antes do primeiro rename e liberação do lock transacional. A repetição pode duplicar cadernos. Exigir plano durável e prova de recuperação após COMMIT sem duplicação, em fixture sintética isolada, com recibos das duas pontas.
