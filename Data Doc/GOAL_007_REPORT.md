# Goal 07 — Rumo: Pluggy & Inteligência Financeira

**Status geral: parcial.** A integração de leitura em produção, o painel gerencial, os webhooks, a persistência cifrada e o agente consultivo foram implementados. A autonomia de escrita pelo agente e parte das análises financeiras avançadas permanecem pendentes; o contrato central atual da Caixa de Agentes só autoriza ferramentas read-only. Nenhuma credencial real foi configurada e nenhuma chamada externa foi feita.

## Baseline e Git

- Checkout: `/home/meada/projetos/orbit` · branch `main` · HEAD `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`.
- Ao concluir, `git status --short` continha 511 entradas, incluindo mudanças anteriores de vários Goals. As alterações específicas do Goal 07 estão listadas abaixo; arquivos compartilhados como `main.ts`, `rumo-assistant.ts` e `package.json` já tinham diffs preexistentes.
- Não foi criado commit nem feito push: a working tree compartilhada não permite separar com segurança todo o conteúdo preexistente dos incrementos deste Goal. Nenhuma alteração foi descartada.
- Os Client ID/Secret fictícios do texto do Goal não foram usados, copiados para arquivos ou enviados a qualquer endpoint.

## Implementado

- Subplugin `rumo-finance`, registrado na Caixa de Agentes e no runtime Rumo, sem dependência Pluggy no Core. A integração externa, o processamento monetário determinístico e os serviços de gestão ficam separados.
- Cliente Pluggy restrito a `https://api.pluggy.ai`, autenticação server-side por API key com cache de duas horas, timeout, retry limitado para `429`/`5xx`, paginação e mensagens de erro sanitizadas.
- Configuração administrativa com credenciais cifradas no servidor, IDs manuais MeuPluggy (limite de cinco), ativação, periodicidade mínima entre 24 horas e 7 dias, teste de conectividade e configuração de webhook. Não há Sandbox.
- Migration `264_rumo_finance_pluggy.sql`: conexões, snapshots bancários append-only e cifrados, revisões/tombstones, classificações, categorias, ledger manual, orçamentos, metas, conhecimento temporal individual e fila de eventos deduplicada.
- Sincronização manual e periódica, lease por item, snapshots idempotentes, reconciliação de contas/transações ausentes, valores em unidades monetárias inteiras, contas e saldos por moeda, transações, investimentos e faturas quando fornecidos pelo conector.
- Webhook com HMAC-SHA256 sobre bytes originais, tolerância de replay de cinco minutos, deduplicação, fila determinística, tentativas limitadas, histórico e reprocessamento administrativo. O processador não chama IA.
- Dashboard com filtros por datas, conta, categoria e texto; totais separados por moeda; visão de conta/cartão e limites disponíveis; extrato, classificações, entradas manuais, categorias, metas, orçamentos, recorrências detectadas, faturas e investimentos.
- Contexto financeiro do agente é seletivo e limitado por assunto; mensagens de conversas financeiras são cifradas. Fatos declarados podem ser versionados, invalidados temporalmente e recuperados apenas quando relevantes. A ação de exclusão remove os dados financeiros locais e conversas do agente, sem alegar revogação no provedor.
- Testes locais por mocks para o cliente Pluggy, autenticação, retry, HMAC/replay, precisão monetária, recorrências, isolamento por titular e migrations. Nenhum serviço de produto foi iniciado.

## Lacunas e limitações remanescentes

1. **Agente sem escrita autônoma:** o agente financeiro consulta fatos e pode orientar; edições são feitas pelos formulários gerenciais. A configuração de autonomia foi retirada da tela porque o motor compartilhado rejeita ferramentas de escrita. Criar ferramenta estruturada com autorização, confirmação, auditoria e reversibilidade requer evolução explícita do contrato genérico da Caixa de Agentes.
2. **Conhecimento evolutivo parcial:** há registro cifrado, temporal e versionado de fatos declarados. Não há inferência persistida automaticamente, estratégia adaptativa, memória de resultados ou regra de classificação aprendida e confirmada.
3. **Planejamento parcial:** painel oferece orçamento/meta e mostra recorrências; comparação histórica diária/semanal/mensal/anual, projeção de caixa, contas a pagar/receber e estratégia adaptativa ainda não foram entregues.
4. **Reconciliação de cartão limitada pelo provedor:** pagamentos de fatura são excluídos do fluxo quando o Pluggy informa `operationType=PAGAMENTO_FATURA`. A identificação de transferência própria usa descrição de transferência, valor oposto, mesma moeda/item e intervalo de um dia; casos ambíguos precisam de revisão. O ecossistema não fornece um identificador universal para agrupar parcelas, e instituições reportam ciclos e parcelas de maneiras diferentes. Portanto a proteção contra toda duplicidade de parcelas não pode ser garantida apenas com os campos disponíveis.
5. **Cobertura variável:** limite, fatura, parcelas e investimentos só aparecem quando a instituição e o produto os disponibilizam. Dados de faturas abertas podem não ser fornecidos até fechamento/vencimento.
6. **Integração real pendente:** titular ainda precisa cadastrar Client ID/Secret de produção e até cinco `itemId`s MeuPluggy. O endpoint de listagem de itens não está disponível para o fluxo pessoal documentado, então os IDs são informados manualmente. Autorização anual e reautorização permanecem no MeuPluggy.
7. **Webhook depende de configuração externa:** configurar o evento e o segredo no Dashboard Pluggy, quando habilitado na conta, e apontar `PLUGGY_WEBHOOK_URL` para `https://<host-publico>/finance/pluggy/webhooks`; publicar HTTPS na porta padrão. Sem webhook, usar sincronização periódica.
8. **Validação operacional pendente:** a migration 264 está aplicada ao banco Rumo, com checksum igual ao arquivo local; ainda não há teste de conexão Pluggy real nem validação autenticada do dashboard com dados do titular. O teste de conectividade só deve ser feito após inserir credenciais definitivas.

## Validação executada

- **TypeScript de produção da API:** `tsc -p tsconfig.build.json --noEmit` — aprovado.
- **ESLint focal da API e Web:** aprovado, zero warnings nos arquivos alterados de finanças/assistente.
- **Testes locais:** 6 arquivos de teste passaram, 0 falharam: `migrations.spec`, `finance-engine.spec`, `pluggy-client.spec`, `pluggy-webhooks.spec`, `rumo-finance.spec`, `rumo-assistant.spec`.
- **TypeScript completo da Web:** não aprovado devido a arquivos gerados de `Collections` ainda referenciando rotas removidas e contratos Trello/ListIntegration ausentes em componentes não relacionados; não houve erro apontado nas páginas financeiras.
- **TypeScript completo da API (inclui specs):** mantém erros fora deste Goal em `rumo-nutrition.spec.ts` (parâmetro implícito `any`) e nos testes de Vault (`createVaultCategory`, `copyVaultToCard`, `vaultCategories` removidos/inexistentes). Build de produção da API, que exclui essas specs, passou.
- Não foram executados teste funcional com Pluggy real, migration em banco, browser, sincronização real ou testes de instituição financeira.

## Arquivos deste Goal

- API: `products/rumo/app/apps/api/src/plugins/rumo-finance.ts`, `finance-provider.contract.ts`, `pluggy-client.ts`, `pluggy-webhooks.ts`, `finance-engine.ts` e specs correspondentes; `products/rumo/app/apps/api/sql/migrations/264_rumo_finance_pluggy.sql`.
- Integração: `products/rumo/app/apps/api/src/main.ts`, `products/rumo/app/apps/api/src/plugins/rumo-assistant.ts`, `products/rumo/app/apps/api/src/plugins/rumo-assistant.spec.ts`, `products/rumo/app/apps/api/package.json`.
- Web: `products/rumo/app/apps/web/app/finance/page.tsx`, `products/rumo/app/apps/web/app/finance/settings/page.tsx`, `products/rumo/app/apps/web/app/assistant/page.tsx`.
- Este relatório e os registros incrementais em `Data Doc/PROGRESS.md` e `Data Doc/COVERAGE_REPORT.md`.

## Fontes oficiais consultadas

- [Meu Pluggy — uso pessoal](https://docs.pluggy.ai/pt/docs/guides/meu-pluggy-personal-use): modalidade pessoal gratuita, limite de conexões, atualização diária, retenção/autorização e IDs manuais.
- [Referência de Webhooks](https://docs.pluggy.ai/en/reference/webhooks) e [segurança de Webhooks](https://docs.pluggy.ai/en/docs/developer-tools/webhook-security): configuração, assinatura, timestamp e processamento.
- [Conta e `creditData`](https://v2.docs.pluggy.ai/en/reference/account/accounts-retrieve), [parcelas de cartão](https://docs.pluggy.ai/en/docs/products/credit-card-installments), [ciclo de fatura](https://docs.pluggy.ai/en/docs/products/credit-card-statement-cycle) e [limites operacionais Open Finance](https://docs.pluggy.ai/en/docs/open-finance/rate-limits): variabilidade de payload, identidade e limites por instituição.
- [Autenticação](https://docs.pluggy.ai/en/reference/authentication), [paginação de transações](https://v1.docs.pluggy.ai/reference/transactions-list-by-cursor) e [limites de API](https://docs.pluggy.ai/en/reference/rate-limits).
- [Planos Pluggy](https://www.pluggy.ai/precos): modalidade de uso pessoal é distinta do plano Customer pago; não houve contratação ou tentativa de contornar limites.

## Revalidação operacional — 2026-12-17

- Leitura `READ ONLY` no banco do runtime Rumo confirmou migration `264_rumo_finance_pluggy.sql` aplicada e checksum correspondente ao arquivo atual; tabelas financeiras presentes. Migration 263 também está aplicada e íntegra. Nos bancos Forge, Workspace e Gastro, as tabelas específicas Rumo não existem.
- O banco Rumo tem 0 configurações financeiras e 0 conexões; processo sem credenciais Pluggy no ambiente. Nenhuma chamada externa ou leitura de dados financeiros ocorreu.
- 45/45 testes locais focais de migration, Pluggy, engine financeiro, assistente e nutrição passaram; typecheck de produção da API Rumo passou. Health local Rumo HTTP 200. Esses resultados não substituem validação com credenciais, webhook HTTPS ou dados de conta reais.
- Status continua parcial: a migration está conciliada; autenticação/conectividade real, webhook público e capacidade de escrita autônoma segura continuam pendentes conforme contrato documentado.
