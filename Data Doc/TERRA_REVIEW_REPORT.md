# Relatório de revisão Terra — Goal 02

**Data:** 2026-12-15 (America/Recife)
**Repositório:** `/home/meada/projetos/orbit`
**Baseline documentada:** `main` / `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`
**Escopo:** apenas a lacuna Terra encontrada nos documentos do Goal 01 e dependências necessárias para verificá-la. Nenhum código, banco ou ambiente operacional foi alterado.

## Resultado quantitativo

| Estado | Quantidade |
|---|---:|
| Lacunas originalmente identificadas | 1 |
| Integralmente resolvidas | 0 |
| Parcialmente resolvidas | 1 |
| Pendentes sem investigação | 0 |

`TR-0001` foi parcialmente resolvida: a autoridade pretendida para o scaffold pode ser identificada pelo caminho do gerador e provisionador, mas a implementação local atual contém gates incompatíveis e o manifesto de scaffold não passa pela validação de versões. O resultado e os limites estão consolidados no Knowledge Base, seção 6.3 e seção 16.

## 1. Verificação da baseline e divergências

- Branch atual: `main`; SHA atual: `71ba64f82ce4b9f9f35295f04aca6b02c60906a5`. Ambos coincidem com os valores documentados pelo Luna.
- O Goal 01 registrou 306 entradas de working tree anteriores à pasta documental. A revisão observou 307 entradas de status porcelain, sendo 306 fora de `Data Doc/`; a entrada adicional é a pasta documental desta execução.
- A comparação nominal dos 4.114 caminhos e dos estados agregados de cada caminho identificou uma alteração de estado: `.orbit/validations/core-latest.json` passou de `tracked/clean` no manifesto do Luna para `tracked/M`. O índice atual não apresenta alterações staged, enquanto a captura original registrou uma. Como o inventário não preservou hashes dos diffs, não se pode garantir que os demais conteúdos locais sejam iguais.
- Os arquivos relacionados abaixo, salvo o recibo de validação mencionado acima, já fazem parte do conjunto local não commitado documentado pelo Luna; suas alterações foram lidas como estado de trabalho, não atribuídas ao commit `71ba64f`. Os arquivos `tools/orbit/generate.mjs`, `tools/orbit/core-scaffold.mjs`, `tools/orbit/core-environment.mjs` e `workspace/app/apps/api/src/plugins/environment-management/runtime/model.ts` estavam limpos em relação ao Git durante esta revisão.
- O projeto não foi revertido nem alterado para reproduzir o commit. Não foram iniciados serviços, consultados bancos ou usados dados de runtime.

## 2. Inventário das lacunas Terra

### TR-0001 — fonte de verdade e fronteiras de criação de produto

**Estado:** parcial (`[TERRA_PARTIAL:TR-0001]` em `ORBITA_KNOWLEDGE_BASE.md`).

**Questão original:** distinguir uma base física Core obrigatória em `products/` do scaffold canônico versionado em `packages/orbit-core/scaffold/` e reconciliar os fluxos de provisionamento e registro do Workspace.

**Conclusão suportada pelo código:**

1. `tools/orbit/generate.mjs` lê `packages/orbit-core/scaffold/`, valida o manifesto e a aprovação Core, materializa o produto em `products/<id>/` e grava perfil `basedOn: core`, `coreValidationEnvironment: core` (`:306-326`, `:365-379`). Logo, Core é fonte do scaffold, não uma pasta que precise existir como `products/core`.
2. O endpoint de provisionamento do Workspace delega ao CLI `generate product ... --base core`, valida o perfil e retorna `created-not-started`; não instala dependências, não aplica migrations nem inicia processos (`workspace/app/apps/api/src/plugins/environment-management/runtime/provisioning.ts:52-93`).
3. O endpoint separado `/ai/projects` (`workspace/app/apps/api/src/main.ts:1483`) registra em `ai_projects` o caminho de uma aplicação já gerada. O serviço valida ID, nome, `app`, `basedOn: core` e ambiente de validação antes de gravar (`workspace/app/apps/api/src/plugins/ai/prompt-sessions.ts:239-273`).
4. `orbit.workspace.json` declara Core em `validationEnvironments`, fora de `runtimes` (`:47-62`); `tools/orbit/core-environment.mjs:43-44` rejeita Core na lista de runtimes.

**Rastreio da tela e limitação da validação:** a tela de perfil executa primeiro `POST /environment-management/provision/environments` e depois `POST /ai/projects` (`workspace/app/apps/web/app/profile/page.tsx:317-333`). Se a segunda chamada falhar, esse trecho não contém compensação visível para a primeira. `generatedProductPath` valida a forma e os campos do perfil, mas não confere manifesto de geração, hashes ou recibo: o atributo `basedOn: core`, por si, não prova proveniência. O CLI oferece `--target`; `products/<id>/` é seu padrão e é o destino usado pelo provisionador. A exclusividade do Workspace é regra documentada de produto; o CLI é acessível como ferramenta direta, de modo que sua existência não demonstra imposição dessa exclusividade em todas as chamadas.

**Recibo de aprovação:** em leitura dirigida, o recibo atual declara estado `passed`, mas suas versões Core e UI diferem dos manifests locais. `requireCoreApproval` rejeita a divergência de versões (`tools/orbit/core-scaffold.mjs:84-90`), independentemente do fingerprint. O teste somente de leitura do validador de scaffold também retornou `Versões Core/UI do scaffold desatualizadas`. A tentativa de calcular o fingerprint integral foi interrompida após espera prolongada; seu valor não foi verificado. O recibo passou de limpo no inventário do Luna a modificado no Git e não foi alterado por esta revisão.

**Incompatibilidade local adicional, diretamente relacionada:** `workspace/app/apps/api/src/plugins/environment-management/runtime/model.ts:37-82` aceita perfis dinâmicos somente quando `basedOn: prod`, tanto para descoberta (`generatedProducts`) quanto para validação de registro (`isGeneratedProduct`). A alteração local de `provisioning.ts` gera/aceita `basedOn: core`. `provisioningOptions` usa `readRegistry()` e `createWorkspaceProject` também consulta esse registro (`provisioning.ts:124-129`, `:209-224`). Portanto, estaticamente, o produto que o provisionador acabou de gerar não satisfaz o filtro de descoberta usado nesses fluxos subsequentes. Não foi feito teste operacional para confirmar o efeito de ponta a ponta.

**Bloqueio do gerador no snapshot local:** `packages/orbit-core/package.json:3` declara Core `1.19.17`, `packages/orbit-ui/package.json:3` declara UI `1.4.135`, enquanto `packages/orbit-core/scaffold/product-manifest.json` declara Core `1.19.11` e UI `1.4.134`. `validateScaffoldManifest` exige igualdade de versões (`tools/orbit/core-scaffold.mjs`, função `validateScaffoldManifest`); `buildCoreValidationPlan` aplica esse validador (`tools/orbit/core-environment.mjs:93-125`). O resultado anterior do teste CLI do Goal 01 já registrava esse bloqueio. A revisão não tentou gerar um produto ou escrever recibos.

**Inconsistências documentais/contratuais adicionais:**

- As instruções em `packages/orbit-core/src/orbit-architecture-prompt.ts:45` e `workspace/app/apps/api/src/orbit-architecture-prompt.ts:45` dizem que o gerador usa Workspace (`prod`) como base; `docs/arquitetura/INVENTARIO-CORE-E-PLUGINS.md:280` repete essa conclusão. O código atual do gerador e a revisão local de `docs/acceleration/README.md`/`docs/acceleration/generation.md` apontam para Core. As instruções/prompts são alterações locais e entram em conflito com o fluxo executável.
- `packages/orbit-core/src/orbit-architecture.spec.ts:45-47` contém expectativa textual da orientação antiga; `workspace/app/apps/api/src/plugins/environment-management/runtime/model.spec.ts:18` usa fixture `basedOn: prod`. São indícios de contratos/testes que não foram alinhados ao novo provisionador, não prova isolada sobre intenção arquitetural aprovada.
- O teste `workspace/app/apps/api/src/pending-fixes.spec.ts:159` tenta alcançar um conflito de caminho chamando `createProject` sem `product_id` e sem perfil provisionado. A execução descrita pelo Luna falhou antes, na validação de entrada/base. Essa falha é compatível com fixture/teste legado, mas não decide a autoridade do scaffold.

**Por que parcial:** a fonte e a separação conceitual são rastreáveis no gerador atual: scaffold Core em `packages/`, produto resultante em `products/`, Workspace como autoridade, cadastro de `ai_projects` como operação distinta. Contudo, catálogo, provisionador, perfil e textos de arquitetura não concordam no valor `basedOn`, e o manifesto inválido impede validar a geração local atual. A análise documental não escolhe qual código ou contrato deve ser alterado e não executa o fluxo; por isso não declara a lacuna integralmente resolvida.

## 3. Arquivos e evidências investigados

- `Data Doc/ORBITA_KNOWLEDGE_BASE.md`: marcador original TR-0001, arquitetura/projeções e seção atualizada 6.3.
- `Data Doc/COVERAGE_REPORT.md`: inventário e bloqueio CLI anterior.
- `Data Doc/PROGRESS.md`: estado e impedimentos do Goal 01.
- `orbit.workspace.json:47-62`: Core como validation environment; Core/UI e projeções configuradas.
- `tools/orbit/core-environment.mjs:43-44,93-125`: validação de ambiente e manifesto.
- `tools/orbit/core-scaffold.mjs`, `validateScaffoldManifest`, `requireCoreApproval`: hashes, versões e recibo de aprovação.
- `tools/orbit/generate.mjs:287-379`: origem do template, geração do perfil/produto e exigência de aprovação.
- `workspace/app/apps/api/src/plugins/environment-management/runtime/provisioning.ts:52-93,124-129,209-224`: provisionamento Workspace e usos do catálogo.
- `workspace/app/apps/api/src/plugins/environment-management/runtime/model.ts:37-82`: filtros de descoberta/validação `basedOn: prod`.
- `workspace/app/apps/api/src/plugins/ai/prompt-sessions.ts:239-273`, `workspace/app/apps/api/src/main.ts:1483` e `workspace/app/apps/web/app/profile/page.tsx:317-333`: sequência da interface e registro de projeto técnico existente.
- `packages/orbit-core/scaffold/product-manifest.json`, `packages/orbit-core/package.json`, `packages/orbit-ui/package.json`: divergência de versões.
- Prompts e especificações acima: conflito residual entre intenção textual e caminho implementado.

## 4. Inconsistências e limitações remanescentes

- **Inconsistência principal:** provisionador local e projeto técnico exigem perfil Core; catálogo dinâmico continua limitado a perfil prod. Impacta descoberta/listagem e projetos de quadro/provisionamento que dependem do catálogo.
- **Bloqueio de integridade:** versões do manifesto do scaffold não acompanham as versões dos pacotes Core/UI locais; a aprovação Core é vinculada também ao snapshot/commit e não foi criada nesta revisão.
- **Divergência de documentação:** orientação arquitetural local e um inventário de Core ainda anunciam Workspace como origem do scaffold; há teste textual que pode reforçá-la.
- **Baseline divergente:** branch/SHA e total de mudanças correspondem, mas o recibo de aprovação mudou de estado e não há mais arquivo staged. Sem snapshot de diffs/hashes do working tree no Goal 01, não é possível comprovar igualdade exata de conteúdo local por caminho. Os achados descrevem precisamente os arquivos lidos nesta revisão.
- **Não verificado:** execução do endpoint, leitura do catálogo após provisionamento, aprovação e geração efetiva, comportamento de todos os consumidores do catálogo, intenção/aprovação formal para alterar o contrato `basedOn` e banco/runtime.

A conclusão desta revisão não significa que o provisionamento esteja operacional. A correção requer decisão e conciliação de código/testes fora do escopo documental autorizado.
