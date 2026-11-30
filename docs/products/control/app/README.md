# Orbita Control

Painel administrativo da plataforma Orbita, isolado dos runtimes de produto em aplicação, banco, configuração e portas. O produto foi gerado sobre o shell e contratos do Workspace (`prod`); a faixa Core valida o catálogo do Forge e compila o Control contra a versão canônica atual do Core. Core não tem aplicação, runtime nem banco próprios.

## Escopo do produto

- Inventário de ambientes e estado operacional de frontend e API.
- Diagrama vivo da arquitetura Workspace → contexto autorizado → Forge → validação Core, com sinais e contadores dentro dos componentes.
- Telemetria do host e monitoramento RAG em modo somente leitura, respeitando os recursos habilitados em cada produto.
- Estimativa de economia de tokens a partir de métricas observadas; o Control não executa chamadas de IA.
- Pipeline protegida de atualização Forge → Workspace, com validação, logs operacionais e bloqueio em falhas.
- Scaffold de produtos em `products/` e solicitação de quadros pela API autenticada do Workspace.
- Acompanhamento operacional de jobs spider pertencentes ao Forge, sem Codex, rastreamento ou execução de IA no Control.

## Plugins

`delivery` fornece a base de pipeline. `environment-management` depende de `delivery` e implementa operações administrativas. `control-console` é seu plugin filho e compõe as páginas do painel. `spider-operations` é um subplugin do console para consultar jobs do Forge e solicitar intervenções autorizadas. O Core valida essa composição e os contratos compartilhados são reconciliados com o catálogo do Forge.

## Runtime isolado

O namespace técnico deste produto é `control`. A configuração em `product.profile.json` reserva Web `3013`, API `4013` e o banco PostgreSQL `orbit_control`. O runtime verifica que `DATABASE_URL` aponta somente para esse banco. Não reutilize arquivos `.env`, credenciais, volumes ou bancos de outros produtos.

## Preparação local

1. Revise `product.profile.json`. Use o `.env` deste produto; se ele não existir, copie `.env.example` e gere valores independentes para JWT, criptografia, webhook, vault e backup. O `.env` não deve ser versionado.
2. Provisione o role e banco PostgreSQL isolados `orbit_control`, com a mesma credencial declarada em `DATABASE_URL`.
3. Instale dependências com `npm ci` na raiz deste app.
4. Execute `npm run db:prepare` para migrations e seed apenas no banco `orbit_control`.
5. Revise `npm run profile:plan` e aplique a composição com `npm run profile:apply`.
6. Após configurar credenciais e validar o banco, inicie explicitamente pela raiz do produto com `npm run dev` (Web `3013`, API `4013`).

O Control usa os arquivos nativos protegidos dos ambientes para consultas RAG somente leitura; `ORBIT_CONTROL_RAG_ENV_*` permite apontar para outro arquivo de configuração sem copiar credenciais. O token para criação de quadros pertence a uma conta de serviço do Workspace limitada ao grupo selecionado. O token do spider é somente operacional e não pode habilitar execução de código. Consulte `../README.md` para detalhes de configuração.

`/architecture` atualiza a saúde dos serviços a cada 5 segundos e a telemetria agregada de contexto/RAG a cada 10 segundos. O diagrama inclui apenas componentes de IA dos produtos com IA habilitada; fontes sem sinal permanecem desconhecidas. Core aparece como faixa de validação sob demanda, sem estado de runtime. O cache de contexto ainda não tem contadores operacionais e aparece como sem sinal. A página mostra contadores e estados agregados, nunca prompts, respostas ou corpos de documentos.

## Validação de compatibilidade

Na raiz do monorepo, `npm run orbit -- core verify --run` reconcilia primeiro o catálogo Forge e depois valida o Core e compila os produtos registrados para a faixa Core. O comando não inicia serviços, não cria bancos e não aplica migrations.
