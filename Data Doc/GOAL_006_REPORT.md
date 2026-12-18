# GOAL 006 — Agente de Inteligência Nutricional do Rumo

Data da revisão: 2026-12-16 · Branch `main` · HEAD de referência `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`.

## Status

**Parcial.** A implementação local inclui anamnese versionada, diário, hidratação, receitas/listas de compras, catálogo local TACO, busca USDA, tendência de sete dias e controle de intervalo entre perguntas. A migration 263 está aplicada no banco do runtime Rumo e seu checksum corresponde ao arquivo atual. Permanecem sem validação uma sessão autenticada real, consulta remota USDA com chave configurada e jornada completa da UI; por isso não está pronta para operação confirmada.

## Implementado

- Subplugin `rumo-nutrition`, filho do `rumo-assistant`, com navegação própria, permissões de leitura/escrita e duas ferramentas de leitura descobertas pelo registro de plugins: contexto pessoal e consulta de composição de alimento.
- Agente na caixa `/assistant?agent=nutrition`, Luna Low resolvido no backend, sessões identificadas por agente, ferramentas gerais excluídas dessa conversa e ferramentas nutricionais somente leitura. O modelo não tem ferramenta para escrever perfil, refeições ou planos.
- Migration 263 define consentimento, conhecimento temporal/versionado e owner-scoped, diário, planos dependentes de chaves contextuais, estados de revisão, hidratação, receitas, listas de compras e controle persistente de perguntas por agente. Dados sensíveis de perfil, refeições, estratégias e conversas usam `sealProtectedField`; auditoria contém apenas metadados.
- Dashboard `/nutrition` com consentimento explícito, fatos estruturados com origem/data/validade/confiança e histórico, medidas antropométricas, pesquisa de alimentos, registro de refeição confirmado, hidratação, gráficos de tendência alimentar de sete dias, receitas com cálculo determinístico, listas de compras, estratégias versionadas em rascunho, ativação confirmada, revisão após alteração de dependência, revogação e exclusão dos dados.
- Cálculo determinístico de totais fornecidos, sem tratar nutrientes ausentes como zero; IMC adulto e estimativa Mifflin–St Jeor limitados por faixa etária e medidas disponíveis. São indicadores, não diagnósticos.
- Consulta USDA FoodData Central implementada por API oficial, protegida por configuração do servidor `USDA_FDC_API_KEY`, timeout e limite de resultados. A busca consulta primeiro catálogo local de 597 itens TACO, preservando valores ausentes/traços, depois usa USDA se configurado. A interface mostra candidatos e atribuição; alimento, corte e preparo precisam ser confirmados. TBCA não é redistribuída.
- Agente é instruído a pedir contexto faltante, no máximo uma pergunta por turno, usar lacunas persistidas com intervalo de 30 dias, separar declaração/medição/cálculo/hipótese, não presumir causalidade e encaminhar situações clínicas sensíveis a profissional qualificado. Conteúdo de saúde não é copiado para o log de atividade do provedor.

## Validação executada

- Testes focais executados após estas alterações: **2 arquivos de teste aprovados, 0 falhas** (motor/catálogo e serviço/subplugin, incluindo validação de hidratação criptografada e estrutura da migration; sem DB ou provedor operacional).
- TypeScript de produção da API Rumo: `tsc --noEmit -p tsconfig.build.json` — **aprovado**.
- ESLint focal foi aprovado numa execução anterior à última correção pequena do cálculo de leitura do perfil. Na tentativa final, não foi possível executar `npx`/ESLint porque `npx` não existe no ambiente. O lint focal da Web foi executado com o ESLint instalado em `products/rumo/app/node_modules`.
- TSC Web anteriormente apontou erros fora dos arquivos deste Goal: referências geradas para páginas Collections removidas e contratos Trello/ListIntegration. A tela nutricional não constou na lista de erros.

## Planejado, implementado e validado

| Capacidade | Estado |
| --- | --- |
| Plugin/agente e ferramentas read-only | Implementado; contratos e seleção mockada aprovados |
| Consentimento, ownership, criptografia e versionamento | Implementado; migration 263 aplicada no Rumo com checksum validado; sem consentimentos gravados |
| Dashboard sincronizado com fonte de verdade API | Implementado para fatos, refeições, hidratação, receitas, compras e planos; não validado em sessão web autenticada |
| Cálculos determinísticos | Implementado; casos de limites e micronutrientes aprovados |
| Consulta a composição de alimentos | TACO local e USDA fallback implementados; testes locais aprovados, sem consulta externa real |
| Anamnese conversacional progressiva sem repetição | Perguntas prioritárias são persistidas e suprimidas por 30 dias; seleção ainda depende da interpretação do agente |
| Reavaliação de planos dependentes de fatos alterados | Implementada via `depends_on`; SQL e rota ainda sem teste PostgreSQL de integração |
| Menores, gestação/lactação, transtorno alimentar e condições clínicas | Salvaguarda textual e campos de contexto; não há fluxo clínico especializado nem validação funcional abrangente |
| Receitas/listas de compras, hidratação e tendências | Implementadas localmente; sem validação de DB/sessão |

## Limitações e próximos passos

1. A migration 263 está aplicada no banco Rumo com checksum igual ao arquivo. Ainda faltam testes de integração em schema PostgreSQL descartável para ownership, exclusão, histórico, ativação e revisão de estratégia; não reaplicar a migration no banco operacional.
2. Consultar USDA com chave do runtime e verificar correspondência/atribuição sem expor a chave. Não foi feita chamada externa real; sem configuração, a ferramenta responde indisponibilidade sem inventar valores.
3. Executar validação autenticada da UI e uma conversa com o provider Rumo; a autenticação/provider do Goal 005 continua sem sessão disponível e não foi compartilhada.
4. Conectar métricas corporais ao gráfico histórico e testar fluxos completos em sessão autenticada; avaliações de tendências são limitadas aos fatos e registros existentes.
5. Executar testes de integração em banco/schema isolado para owner isolation, revogação, exclusão e revisionamento; esses fluxos não foram validados pelo ledger operacional nem pelos testes com mocks.
6. O agente continua read-only; fatos ditos na conversa não são gravados automaticamente no perfil. O usuário registra fatos no dashboard, evitando que o modelo persista inferências sem confirmação. Automatizar captura exige uma ferramenta de escrita com confirmação explícita e testes de consentimento.

## Fontes e licenciamento

- [USDA FoodData Central API](https://fdc.nal.usda.gov/api-guide/) — API oficial; a instância usa uma chave de servidor não incluída no cliente.
- [TBCA](https://www.tbca.net.br/index.html) — termos restringem reprodução total/parcial e uso comercial; o banco não é empacotado nem copiado.
- [TACO 4ª edição — PDF oficial](https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/taco_4_edicao_ampliada_e_revisada.pdf) — contém permissão de reprodução total/parcial com citação da fonte; catálogo JSON local inclui atribuição NEPA/UNICAMP. O XLSX foi usado apenas para conversão e não foi adicionado ao repositório.
- [OMS: sobrepeso e obesidade](https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight) — classificação de menores requer referências específicas por idade/sexo; por isso não se aplica IMC adulto a menores.
- [Mifflin–St Jeor, PubMed](https://pubmed.ncbi.nlm.nih.gov/2305711/) — referência da estimativa de energia de repouso implementada, restrita a 19–78 anos.

## Git

Nenhum commit ou push foi feito nesta rodada. A branch continua `main`, HEAD de referência `71ba64f`; a working tree já continha alterações extensas de Goals anteriores. Arquivos deste Goal permanecem misturados a mudanças anteriores em `main.ts`, `rumo-assistant.ts`, `assistant/page.tsx`, `codex-provider.ts` e `package.json`, então não foi criado commit parcial que pudesse atribuir conteúdo de outros Goals ao 006.

## Revalidação operacional — 2026-12-17

- **Banco Rumo:** leitura em transação `READ ONLY` confirmou `263_rumo_nutrition.sql` registrada; checksum aplicado idêntico ao arquivo local e tabelas nutricionais presentes. A migration 264 também está aplicada no mesmo banco, com checksum idêntico. Ledger Rumo: 162 entradas, mais recente `264_rumo_finance_pluggy.sql`. Nos bancos Forge, Workspace e Gastro essas tabelas especializadas não existem, preservando o isolamento do produto.
- **Uso/configuração real:** Rumo tem 0 consentimentos nutricionais, 0 configurações financeiras habilitadas e 0 conexões Pluggy. O processo não tem `USDA_FDC_API_KEY` nem credenciais Pluggy no ambiente. Não houve chamada a provider externo nem leitura de dados pessoais.
- **Testes locais:** 45/45 testes passaram em 12 arquivos focais de migration, nutrição, finanças, Pluggy e assistente. Typecheck de produção da API Rumo (`tsconfig.build.json`) passou. O conjunto testa lógica e mocks; não substitui sessão autenticada nem conexão real.
- **Limites:** o serviço Rumo responde HTTP 200, mas não há consentimento ou configuração de conta para validar fluxo operacional pessoal. O Goal permanece parcial até haver sessão autorizada e chaves necessárias, mantendo os agentes sem escrita financeira autônoma.
