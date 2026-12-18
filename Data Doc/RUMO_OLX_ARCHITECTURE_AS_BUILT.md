# Arquitetura implementada — parcial

```mermaid
flowchart LR
 U[Interface Rumo] --> C[Controller OLX]
 C --> A[Autorização e isolamento por usuário]
 A --> S[Serviço Rumo OLX]
 S --> D[(Tabelas do Rumo)]
 P[Spider: primitives genéricas] -. dependência de plugin .-> C
```

A seta tracejada indica dependência declarada no registry; não há chamada de automação OLX integrada. O cliente HTTPS e o coordenador de etapas existem como código genérico no Forge, copiados fisicamente para Rumo. Nenhum adaptador de navegador foi implementado. O código iClinic original foi preservado.


## Estado após a retomada

RumoOlxBrowserSession agora classifica sessão como ativa somente após HTTP 200 em /anuncios; redirect /acesso ou 401 significa expirada. O worker recusa estados diferentes de valid. O editor persiste categoria e IDs de imagens selecionadas; o serviço verifica prontidão local. Isso não completa o fluxo OLX: worker não está registrado, não há adapter nem endpoint de enqueue/sync; nenhum efeito externo é executado.

```mermaid
flowchart LR
 UI[Editor Rumo] --> API[Controller autorizado]
 API --> DOM[Produtos, rascunhos e imagens]
 UI --> SESS[Conectar no browser visível]
 SESS --> VAULT[Estado cifrado por proprietário]
 TIMER[Verificação periódica] --> OLX[conta.olx.com.br/anuncios]
 TIMER --> ALERT[PluginNotifications no Core]
 LEDGER[Ledger local] -. sem worker/adapter registrado .-> OLX
```



## Incremento 3 — fila e publicação assistida

Agora existem rota autenticada de enqueue por anúncio, chave idempotente, confirmação explícita no botão, readiness de campos/imagens, worker registrado e adaptador Rumo com Playwright visual. O adaptador limita requisições ao domínio HTTPS olx.com.br, reutiliza somente a sessão cifrada do proprietário, preenche categoria/título/descrição/preço/imagens, não inclui observações privadas do produto, e nunca repete após o limite de submit. Resultado sem evidência de item/URL fica inconclusivo; a tela oferece conciliação humana explícita ou retry somente quando a operação parou antes do submit. Alterações locais ficam bloqueadas enquanto há operação ativa.

O adaptador atualmente implementa apenas publicação nova. Atualização, sync/importação e chat ainda não têm transporte operacional. É implementação ainda não testada, e seletores/formulários OLX, 2FA, CAPTCHA, egress real e resultado não foram validados manualmente. O Playwright abre janela no host que roda a API; quando esse host não tem display, a operação falha/intervenção.

## Adendo 2026-12-15

A integração oficial OAuth e o webhook são componentes do subplugin Rumo/OLX e não foram inseridos no plugin genérico Spider nem em Gastro. `RumoOlxApiConnection` realiza estado OAuth de uso único, cifragem do token com a criptografia de cofre existente, configuração do webhook e validação do segredo por hash. `RumoOlxWebhookController` expõe somente rota de ingresso estreita, protegida por token de alta entropia, allowlist de IP configurável e rate limit.

`RumoOlxBrowserAdapter` agora contempla publicação e edição autenticadas em janela visível, e sync público headless isolado de rede. A sync captura metadados de schema.org/OG e mantém snapshot separado. Desafios antes do submit podem ser resolvidos manualmente na janela aberta; a operação tem lease de 10 minutos e janela de espera de 5 minutos. Resultado ambíguo após submit continua em conciliação, sem retry.

A capacidade de IA multimodal reutiliza `CodexAiService.completeUntrustedText` e o fluxo local de imagem existente; não habilita ferramentas de execução e não salva campos por conta própria. Sugestões de chat seguem separadas do envio externo.



## Incremento 5 — revisão do uso do Spider

A consulta pública agora reutiliza `products/rumo/app/apps/api/src/plugins/external-project-spider/secure-web-request.ts`: HTTPS, host exato, DNS resolvido e pinado no agente TLS, timeout de 10 s, resposta máxima de 1 MiB, sem redirect e sem retry. O subplugin OLX extrai JSON-LD/OG do HTML obtido e grava o snapshot sem tocar no rascunho. Assim sync não inicia Chromium headless. Publicação e edição autenticadas permanecem no adaptador Playwright específico de Rumo/OLX, pois precisam da sessão manual e da interação visível; não são responsabilidade do Spider genérico.

```mermaid
flowchart LR
 UI[UI Rumo] --> API[Controller e autorização]
 API --> DB[(Produtos, anúncios e ledger)]
 API --> Q[Fila/worker]
 Q --> B[Adaptador OLX autenticado]
 B --> PW[Playwright visível + sessão cifrada]
 Q --> S[Spider HTTPS genérico]
 S --> HTML[Metadados públicos OLX]
 HTML --> SNAP[Snapshot e comparação local]
 API --> AI[Codex AI estruturada e opcional]
 API --> CHAT[OAuth/webhook de chat]
```

O fluxo do Spider é estritamente GET público de host exato. O helper genérico permite verbo/authorization no contrato, mas o sync só usa GET sem credencial.


O vínculo de anúncio existente inicia em `pending_verification`; o estado `published` só aparece depois de consulta pública com metadados reconhecidos. Isso evita confiar em URL fornecida como prova da publicação e conserva separado o conteúdo local do snapshot externo.


### Consistência Spider Forge/Rumo

A extensão `accept` (validada por comprimento/CRLF e mantendo JSON como padrão) foi espelhada em `forge/app/apps/api/src/plugins/external-project-spider/secure-web-request.ts` e `products/rumo/app/apps/api/src/plugins/external-project-spider/secure-web-request.ts`. As cópias agora devem ser idênticas e o consumidor Rumo a usa apenas para leitura HTML pública OLX.
