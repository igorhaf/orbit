# Gateway privado Workspace → Forge

Demanda canônica do Workspace `599f6159-1931-46a1-9ebf-56fd26e24818`, revisão 2.

## Planejamento pelo painel Codex

O painel Workspace envia criação, consulta, turnos de texto e interrupção ao Forge. A sessão e o projeto são autorizados no Workspace e vinculados ao ator real. O Forge consulta a conta e as permissões em seu próprio banco e resolve o destino somente pelo mapeamento explícito de IDs de projeto. Cada consulta ou turno revalida a associação da conversa ao destino. Simulação ROOT e personificação são rejeitadas.

O endpoint privado `POST /internal/workspace/codex` é montado antes dos parsers JSON. O HMAC-SHA-256 cobre versão de protocolo, método, caminho exato, audiência, expiração, nonce, ID de requisição e SHA-256 dos bytes originais. O Forge valida a assinatura e consome o nonce no banco local antes de decodificar JSON. Repetir o mesmo nonce resulta em 409. O ID de requisição é autenticado e não fornece idempotência de negócio. O cliente rejeita redirecionamentos e envia somente cabeçalhos de autenticação de serviço. O gateway recusa JWT, cookies e cabeçalhos de simulação/personificação.

O Forge inicia o app-server de planejamento em modo somente leitura, com aprovação desabilitada, MCP vazio, ferramentas de execução desabilitadas e ambiente de subprocesso por allowlist. O histórico novo pertence ao Forge e a associação da sessão ao projeto de origem pertence ao Workspace. Conversas locais antigas, configurações de projeto pela lateral, anexos, escolha de modelo e ações de escrita não entram no fluxo remoto. Sessões novas são vinculadas em dois bancos em operações separadas. Uma queda entre a criação remota e a persistência da associação pode deixar uma sessão órfã. O cursor de conversa é informativo e por conexão, e o painel consulta snapshots de histórico. O feed usa uma projeção de metadados, com autorização atual de quadro e projeto, sem mensagens, respostas, comandos, diffs ou erros brutos.

## Execução de cartões

`POST /cards/:id/runs` devolve 503 no Workspace. O runtime `prod` não agenda o worker local de `card_runs`, não pode reivindicar nem processar esses runs e não inicia IA de cartões, comentários ou autorun. A política compartilhada restringe a execução local à identidade técnica `dev`. As APIs de histórico continuam disponíveis conforme suas permissões. O fluxo nativo do Forge continua usando o serviço Core de execução, o coordenador físico e as regras atuais de checkout. O worker confere ownership e cancelamento ao iniciar o processamento e novamente junto à chamada do executor.

A fronteira de execução isolada atual recompõe contexto a partir do cartão, Grupo, projeto e autorização locais. Ela ainda precisa de um consumidor do snapshot autenticado do Workspace que vincule separadamente a identidade de origem e a identidade do checkout Forge. Um cartão sombra submetido ao enqueue atual teria um manifesto recomposto no Forge e perderia as verificações da revisão, do ACL, da seleção de fontes e do escopo da origem. O envio permanece fechado até existir esse vínculo e a revalidação assinada de autoridade no limite do executor, sob lease e antes de chamar o adaptador.

Esse trabalho também requer snapshot transacional na origem, endpoint de autoridade, lista técnica dedicada e vínculo imutável com a origem, idempotência persistente, fila e eventos monotônicos retomáveis, cancelamento remoto pelo supervisor e DTOs de status e contexto. Não há migração de mapeamento de runs, criação de cartão sombra nem garantia de atualização em tempo real para execução remota de cartões nesta entrega.

## Configuração pendente no host

- A migração `227_workspace_dispatch.sql` foi aplicada em 2026-11-29 ao banco local de desenvolvimento do Forge (`orbit_native_dev`). O checksum foi registrado em `schema_migrations` e a tabela de nonces foi confirmada. Essa migração cobre somente o replay do gateway de planejamento; ela não habilita a execução remota de cartões.
- Configurar `ORBIT_FORGE_CODEX_SECRET` nos dois serviços por meio do mecanismo de segredos do host. Provisionar credencial dedicada com ao menos 32 bytes e manter essa chave fora dos subprocessos.
- Configurar no Workspace `ORBIT_FORGE_CODEX_ORIGIN` com a origem HTTPS privada do Forge. O Forge pode terminar TLS no listener Nest com `ORBIT_FORGE_TLS_CERT_PATH` e `ORBIT_FORGE_TLS_KEY_PATH`. O cliente precisa confiar na CA usada. Restringir a rota na rede e validar a compatibilidade com o encaminhamento e as sondas do host.
- HTTP direto aceita apenas IPv4 ou IPv6 de loopback, mediante `ORBIT_ENV=development` e `ORBIT_FORGE_CODEX_LOOPBACK_HTTP=1` nos dois hosts. O Forge rejeita cabeçalhos de encaminhamento nesse modo.
- Provisionar no Forge o mapeamento `ORBIT_FORGE_CODEX_PROJECT_MAP` como JSON de UUID de projeto Workspace para UUID de projeto Forge. Prover contas com o mesmo identificador de ator em ambos os serviços, acesso ao respectivo projeto e permissões conforme a ação. O mapeamento não concede acesso.
- Homologar versão e opções do app-server Codex, TLS, replay com PostgreSQL, retomada e cancelamento em dois serviços isolados. A implantação do planejamento não habilita a execução de cartões. A homologação da execução depende do supervisor externo, das worktrees e da fronteira de autoridade descrita acima.

Estado local em 2026-11-29: o gateway de desenvolvimento foi provisionado nos `.env` ignorados pelo Git. Uma chave de serviço aleatória foi gravada nos dois arquivos com permissão `0600`; Workspace aponta para `http://127.0.0.1:4001` e Forge contém seis mapeamentos explícitos de projetos. A identidade ROOT e a propriedade desses projetos foram conferidas nos bancos isolados. O runtime host injeta `ORBIT_ENV=development`, exigido pelo transporte loopback. O host de produção ainda requer origem HTTPS, certificado confiável, segredo e mapeamento próprios. O banco local teve de ser consultado como usuário PostgreSQL do sistema porque os hostnames dos `.env` não resolvem fora da rede dos serviços.

O código e a migração foram publicados no monorepo pela tag `NA-RC5`. Os serviços não foram reiniciados nesta etapa; a integração ainda precisa de um teste funcional quando Forge e Workspace forem iniciados pelo launcher do produto.
