# Goal 003 — Matriz inicial de componentes e reutilização

Captura: 2026-12-15. Branch `main`, HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`; working tree com alterações locais anteriores. Classificação preliminar, sujeita à confirmação dos contratos e dos testes. Nenhuma execução externa foi realizada.

| Componente e localização | Responsabilidade e consumidores | Contrato, dependências e estado | Classificação e riscos | Testes |
|---|---|---|---|---|
| `forge/app/apps/api/src/plugins/external-project-spider/crawler.ts` | Leitura limitada de páginas públicas para descoberta em Forge | GET público, valida DNS/host e redirecionamentos, limites e sanitização; não implementa login, JS, formulários ou upload | Extração de responsabilidade genérica somente se demonstrada necessária; adaptar para OLX autenticada mudaria o modelo de segurança e pode afetar a Gastro | `spider.spec.ts` |
| `.../external-project-spider/spider.service.ts`, `saas/iclinic.ts` | Jobs, evidências e demandas de engenharia iClinic | Persistência no banco Forge e acoplamento à taxonomia iClinic; recuperação marca jobs interrompidos como falhos | Não aplicável diretamente a sessões e efeitos externos Rumo; preservar isolamento e regressão Forge/Gastro | `spider.spec.ts`, `operations-route.spec.ts` |
| `products/rumo/app/apps/api/src/plugins/ai/ai.plugin.ts`, `codex-provider.ts` | IA assistiva e ação textual; catálogo do provedor | `complete` e `completeUntrustedText`; uso opcional, desconhecido permanece nulo; imagens no caminho de execução não comprovam contrato assistivo de imagem | Reutilização mediante extensão compatível e validação estruturada; não habilitar execução de código no Rumo | `codex-provider.policy.spec.ts`, `knowledge-retrieval.spec.ts` |
| `products/rumo/app/apps/api/src/plugins/ai/queue-management.ts`, `prompt-sessions.ts` | Inspeção de filas e processamento de trabalhos de cartões | Gestão ligada a tabelas de cartões/execução, com exemplos de claim e heartbeat | Reutilização mediante extensão compatível ou implementação específica justificada; não presumir idempotência para efeitos externos | `queue-management.spec.ts` |
| `products/rumo/app/apps/api/src/access/`, registry e SDK de plugins | Autorização, composição e disponibilidade por plugin | Subplugins declaram pai/dependências; garantir checagem de ator, conta e produto | Reutilização mediante extensão compatível; evitar exposição de dados de outra conta ou da simulação ROOT | `plugins/contract.spec.ts`, testes access |
| OLX APIs oficiais | Importação/status de anúncios e integração de chat | OAuth, permissões e credenciamento; publicação de anúncio sujeita a plano e categorias suportadas | Reutilização mediante integração específica Rumo. Não presumir suporte a todos os itens domésticos; sem acesso real sua operação não está validada | Documentação oficial: [categorias](https://developers.olx.com.br/anuncio/home.html), [importação](https://developers.olx.com.br/anuncio/api/import.html), [chat](https://developers.olx.com.br/chat/home.html) |

## Limites identificados

- A API OLX lista categorias específicas, incluindo celulares e telefonia, mas não comprova suporte geral aos produtos domésticos. Publicação por API requer credenciais OAuth e condições de contratação indicadas na documentação oficial. Sessão, categoria, conta e homologação reais não foram verificadas.
- O spider existente recupera páginas públicas, não é uma infraestrutura operacional de automação autenticada. Bibliotecas de teste de navegador não comprovam uma capacidade operacional.
- O Rumo proíbe iniciar navegadores/Selenium neste host. Nenhuma publicação ou mensagem real foi autorizada para teste.
- A matriz não comprova que qualquer capacidade OLX esteja implementada; ela orienta o diagnóstico antes de mudanças estruturais.


## Atualização de implementação (2026-12-15)

| Componente | Uso efetivo no Rumo | Situação |
|---|---|---|
| External Project Spider (web-workflow, secure-web-request) | Primitivas genéricas e coordenador injetável; seletores/ações OLX e browser autenticado não conectados | Extensão genérica implementada; integração OLX pendente |
| Registry e autorização Orbit | Subplugin rumo-olx depende do pai external-project-spider; controller checa ator, estado do plugin, permissão e simulação ROOT | Código presente; runtime não revalidado |
| IA Rumo | completeUntrustedText para rascunho de título/descrição, JSON validado e aplicação explícita | Testes simulados anteriores; sem chamada real |
| Notificações Core | PluginNotifications.publish emite aviso de sessão expirada | Implementado em mudanças anteriores; projeções e locks têm divergências documentadas |
| Playwright no Rumo | Abre browser visível para login/2FA, captura estado cifrado e usa APIRequestContext para verificar /anuncios | Sessão implementada; browser/conta não validados |

A página pública da OLX confirma que conta.olx.com.br/anuncios redireciona sessão não autenticada para /acesso. A API de anúncios é documentada com OAuth e cobertura limitada a Autos, Imóveis, Peças e Agro; o chat oferece webhook e envio por endpoints oficiais com OAuth. Essas APIs não comprovam publicação de produtos domésticos em conta pessoal. Referências: [autenticação](https://developers.olx.com.br/anuncio/api/oauth.html), [categorias](https://developers.olx.com.br/anuncio/home.html), [receber chat](https://developers.olx.com.br/chat/receive_message.html), [enviar chat](https://developers.olx.com.br/chat/send_message.html).


## Correção — incremento 3

A implementação atual adicionou browser-adapter.ts e registro do RumoOlxWorker no main.ts. A publicação nova está conectada ao ledger e ao Playwright; update/sync e chat seguem sem adaptador. Esta conexão ainda não foi testada e não altera a conclusão de que a API oficial não demonstra suporte geral a categorias domésticas.

## Componentes adicionados/estendidos em 2026-12-15

| Componente | Localização | Uso nesta entrega | Validação/limite |
|---|---|---|---|
| CodexAiService multimodal não confiável | `products/rumo/app/apps/api/src/plugins/ai/codex-provider.ts` | Reutiliza CLI e transmissão de imagens, mantendo ferramentas desabilitadas | Lint limpo; nenhuma chamada de modelo foi realizada |
| API oficial OLX | `rumo-olx/olx-client.ts`, `api-connection.ts` | OAuth, send chat e ativação/desativação do webhook | Credenciais aprovadas são pré-requisito externo; sem request real |
| Notificações Core | `rumo-olx/chat-service.ts`, `worker.ts` | Avisos para mensagem recebida e operação de anúncio | Contrato compilado; integração operacional não testada |
| Rate limiter Core | `access/request-rate-limits.ts` | Limita endpoint público do webhook por origem | Depende schema operacional existente e proxy configurado |
| Playwright | `rumo-olx/browser-adapter.ts` | Edição/publicação visível; sync público restrito aos hosts OLX | Sem navegador iniciado; selectors permanecem não validados |



## Revisão após incremento 5

| Componente | Uso final observado | Limite atual |
|---|---|---|
| Spider `secure-web-request.ts` do Rumo | GET público da página vinculada, DNS pinado, HTTPS/host exato, sem redirect, 1 MiB/10 s | Sem browser JS; redirect e falhas viram leitura inconclusiva; não carrega sessão |
| Spider `web-workflow.ts`/crawler | Disponibiliza validação e coordenação genérica; crawler público legado é mantido isolado | Não é usado como runner da automação autenticada OLX |
| Adaptador Browser OLX | Publicação/edição autenticada visível; seleção de categoria/atributos e upload | Seletor/categoria precisam validação com usuário; domínio restrito a OLX, conexão não recebe o pinning TLS do helper Spider |
| Estatística de preço | Determinística por região/condição, somente dados inseridos | Cadastro manual, sem crawler de comparáveis ou recomendação qualitativa IA |

A decisão de reaproveitamento reduz custo de browser em sync e preserva a separação entre descoberta pública genérica e regra OLX.


### Consistência Spider Forge/Rumo

A extensão `accept` (validada por comprimento/CRLF e mantendo JSON como padrão) foi espelhada em `forge/app/apps/api/src/plugins/external-project-spider/secure-web-request.ts` e `products/rumo/app/apps/api/src/plugins/external-project-spider/secure-web-request.ts`. As cópias agora devem ser idênticas e o consumidor Rumo a usa apenas para leitura HTML pública OLX.
