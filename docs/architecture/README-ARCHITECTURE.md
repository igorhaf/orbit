# Arquitetura atual da Orbita

O monorepo usa uma única branch `main`. Forge e Workspace são os runtimes-base, identificados tecnicamente por `dev` e `prod`; Safdoulas, Suindá, Gastro Oceânica, Rumo, Adope e Control ficam em `products/`, cada um com aplicação e dados próprios. Core é uma faixa de validação sem runtime ou banco.

| Produto | Runtime | Aplicação | Web / API reservadas |
| --- | --- | --- | --- |
| Forge | `dev` | `forge/app` | `3001` / `4001` |
| Workspace | `prod` | `workspace/app` | `3000` / `4000` |
| Safdoulas | `safdoulas` | `products/safdoulas/app` | `3002` / `4003` |
| Suindá | `suinda` | `products/suinda/app` | `3003` / `4004` |
| Gastro Oceânica | `gastro-oceanica` | `products/gastro-oceanica/app` | `3011` / `4011` |
| Rumo | `rumo` | `products/rumo/app` | `3012` / `4012` |
| Orbita Control | `control` | `products/control/app` | `3013` / `4013` |
| Adope | `adope` | `products/adope/app` | conforme o perfil local |

As portas são reservas de configuração, não prova de disponibilidade. A instalação atual executa aplicações diretamente no sistema operacional, com serviços nativos `systemd --user` e PostgreSQL local. Não há imagens, containers ou Compose como parte da operação do projeto. Os arquivos de ambiente e unidades de serviço são privados da máquina; segredos e bancos não entram no Git.

## Execução e isolamento

Cada ambiente tem seu próprio processo Web/API, arquivo de ambiente, banco PostgreSQL e diretório de dados/backups. Use o runner nativo do monorepo e os serviços do sistema para operar runtimes. A aplicação deve receber apenas as permissões do usuário de sistema que a executa; caminhos de projeto escolhidos para execução precisam estar acessíveis a esse usuário.

Validações de integração que criam banco descartável usam `scripts/with-dev-database.mjs --isolated <comando>`. Configure `ORBIT_TEST_DB_ADMIN_URL` em `apps/api/.env` com um papel administrativo que possa criar e remover bancos no mesmo host e porta de `DATABASE_URL`; o runner cria o banco temporário com o papel da aplicação e o remove ao terminar.

Os serviços locais são configurados fora do repositório, em arquivos do usuário do sistema. A configuração do host não substitui os perfis/versionamento que descrevem os produtos. Para consultar ou operar um serviço, confira sua unidade systemd e o endpoint de saúde da API; uma resposta 404 em `/` não indica indisponibilidade se a API publica saúde em `/health`.

| Camada | Local canônico |
| --- | --- |
| Fontes comuns | `packages/` |
| Projeções dos runtimes | caminhos mapeados em `orbit.workspace.json` |
| Aplicações de produto | `products/<produto>/app` |
| Dados privados dos runtimes-base | `forge/data/` e `workspace/data/` |
| Dados privados de produtos | `products/<produto>/data/` |
| Documentação canônica | `docs/` |

## Governança e responsabilidade

Workspace é a superfície gráfica e o registro das demandas. Toda alteração de código, inclusive em Workspace, Control e Forge, é encaminhada ao executor do Forge. Forge mantém a fonte de verdade e reconcilia plugins, contratos, dependências, permissões, eventos, schemas e definições dos quadros. A faixa Core valida a base limpa e os plugins reconciliados sem montar um runtime de produto.

Somente Control cadastra ambientes e administra instalação/remoção de plugins por meio de operações autenticadas. Control monitora os ambientes, incluindo Forge, sem executar desenvolvimento nem acessar diretamente bancos de outros runtimes. Workspace pode apresentar fluxos administrativos por APIs autenticadas, sem assumir a autoridade do Control. A Loja não deve ser apresentada como operacional enquanto o ciclo completo de instalação e remoção não estiver disponível.

O painel `/architecture` do Control representa em tempo real o fluxo Workspace → contexto autorizado → Forge → validação Core e a saúde de cada produto. Ele atualiza o estado de Web/API em ciclos de 5 segundos e os agregados de RAG/contexto em 10 segundos. Componentes sem telemetria ficam como “sem sinal”; Core é exibido como validação sob demanda, nunca como runtime.

A execução de plugins e as configurações de cada ambiente permanecem isoladas. Capacidades de IA assistiva, memória, RAG, embeddings e caches só são montadas em produtos explicitamente habilitados; Control apenas lê métricas autorizadas. Dados de saúde e outros dados sensíveis não podem ser compartilhados entre runtimes.

## Compatibilidade e fontes compartilhadas

`orbit.workspace.json` declara os seis runtimes-base e os mapas de fontes compartilhadas. Código comum é alterado em `packages/`, versionado e projetado por `shared sync`; projeções precisam passar por `shared check` e pela matriz de compatibilidade. Mudanças específicas de domínio ficam em plugins e subplugins, com dependências e `parentPlugin` reais.

O diretório `docs/` guarda a documentação canônica. O `README.md` da raiz aponta para ela; relatórios e guias não devem ser duplicados na raiz do monorepo. Veja também [visão do monorepo](../project/overview.md), [desenvolvimento acelerado](../acceleration/README.md) e [documentação geral](../README.md).
