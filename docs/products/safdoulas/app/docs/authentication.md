# Autenticação e segurança da conta

## Cadastro e sessões

O cadastro público permanece desativado. Contas são criadas por administradores com `access.manage`, por convite com papéis que o autor pode delegar, ou por fluxos administrativos específicos do produto. A verificação de e-mail não concede papéis. O login consulta a conta pelo e-mail normalizado, verifica a senha e bloqueia contas desativadas ou não verificadas quando o fluxo exige verificação.

Cada sessão é validada contra a conta e a versão atual de `session_version`. Alterações sensíveis de credenciais ou acesso revogam sessões anteriores. Convites e recuperação usam tokens aleatórios de uso único; persistem somente hashes, expiram em 30 minutos e são consumidos transacionalmente. Respostas de recuperação não revelam se uma conta existe, está desativada ou limitada.

## Proteção contra abuso

Limites de login são compartilhados entre instâncias pela base PostgreSQL: até cinco tentativas não resolvidas por conta em 15 minutos e vinte por origem de rede. Os identificadores são HMACs com segredo do servidor; IPs e e-mails brutos não são armazenados nos buckets. Locks transacionais tornam a reserva concorrente. A aplicação usa o IP da conexão e só considera cabeçalhos encaminhados quando há proxy confiável configurado.

## Administração de contas e troca de e-mail

Com `access.manage`, um administrador pode alterar nome, papéis globais delegáveis, estado ativo e senha de uma conta não ROOT em `PATCH /access/users/:id`. Campos desconhecidos são rejeitados; a mudança ocorre em transação, atualiza a versão da sessão e gera auditoria. E-mail e exclusão não são alterados por essa rota.

A troca de e-mail do próprio usuário exige senha atual e confirmação por um link de uso único enviado ao novo endereço. O endereço vigente só muda após a confirmação; o token tem validade de 30 minutos e apenas seu hash é persistido. A confirmação revalida unicidade, atualiza o endereço verificado e revoga sessões na mesma transação. O fluxo administrativo separado `POST /access/users/:id/email-change` atende contas não ROOT ativas, exige confirmação no novo endereço e não grava o endereço de destino nos detalhes de auditoria.

## Histórico de acesso

`GET /account/login-history` mostra até 100 logins recentes da própria conta, limitados a 180 dias. O servidor guarda somente uma descrição aproximada de navegador/plataforma, não o User-Agent nem o IP bruto. Em logins bem-sucedidos, registros antigos e excedentes ao limite de retenção por conta são removidos. Falhas de login não aparecem nesse histórico.

`GET /account/security-activity` mostra rótulos de uma lista explícita de eventos relevantes nos últimos 180 dias; não expõe alvos nem detalhes da auditoria. Alterações de perfil, credenciais e recuperação são auditadas na mesma transação da operação correspondente quando aplicável.

## Login social OIDC

Provedores aparecem somente quando configurados em `ORBIT_SOCIAL_PROVIDERS` com `ORBIT_OAUTH_<ID>_CLIENT_ID`, `ORBIT_OAUTH_<ID>_CLIENT_SECRET` e `ORBIT_OAUTH_<ID>_ISSUER`. Configure `API_PUBLIC_URL` para o callback registrado e `WEB_ORIGIN` para o retorno ao cliente. O fluxo usa Authorization Code com PKCE S256, estado e nonce de uso único, HTTPS, validação de issuer/audience/expiração/assinatura e e-mail confirmado correspondente a uma conta Orbit existente, verificada e ativa. Login social não cria contas nem concede papéis. OIDC respeita o MFA já ativado na conta; o callback de formulário tem limite de 16 KiB.

## Verificação em duas etapas por e-mail

O usuário pode ativar ou desativar MFA no perfil. A mudança exige a senha atual e um código enviado ao endereço confirmado. Códigos de login são de uso único, expiram em dez minutos, ficam armazenados como HMAC, são vinculados à versão da sessão e aceitam até cinco tentativas inválidas. A emissão é serializada e limitada a cinco por conta, finalidade e janela móvel de uma hora. Solicitações e confirmações também são limitadas por conta e origem. O envio depende da configuração SMTP do ambiente.

## Migrações por runtime

Os seis runtimes mantêm históricos e identificadores de migrations próprios. Consulte e aplique somente os arquivos do runtime e do banco correspondentes; nomes numéricos semelhantes não comprovam equivalência de ledger. Nenhuma migration operacional deve ser executada como parte da leitura deste documento.
