# Navegação dos cadastros da Gastro Oceânica

O menu da Gastro agrupa as rotas de domínio em Atendimento, Pessoas e equipe, e Cadastros administrativos. Cada link abre a lista de registros já existente, filtrada pelo tipo correspondente: pessoas atendidas, profissionais, equipes, contatos auxiliares, especialidades, procedimentos e serviços, convênios, planos e coberturas. “Todos os cadastros” mantém acesso ao catálogo completo.

Os links usam o catálogo versionado `gastro-clinic`, sua autorização de leitura e as verificações de acesso por workspace e recurso do Orbit. A navegação não cria um segundo fluxo de cadastro nem concede permissões adicionais.

Na home, o indicador **Atendimentos em andamento** também abre a lista versionada de atendimentos no workspace selecionado. O atalho só é apresentado quando as permissões efetivas permitem leitura clínica; o destino continua revalidando o acesso por registro.

O grupo Comunicação profissional expõe os modelos versionados de SMS, e-mail e aniversário. A implementação cobre rascunhos e prévia local fictícia; envio e integração externa permanecem indisponíveis. Veja [modelos de comunicação](communication-templates.md).

O cadastro de contatos auxiliares segue o formulário observado: nome obrigatório; e-mail, telefone e endereço opcionais. Nome, e-mail e telefone podem ser pesquisados após autorização por registro e descriptografia. O título persistido é genérico e fixado pelo servidor para evitar duplicar campos sensíveis em texto simples; o nome é apresentado apenas a quem já pode ler o payload.

O inventário observado também mostra a separação visual entre profissionais de saúde e recepcionistas e a especialidade/tipo de acesso da conta atual. Não foi observado cadastro, convite ou edição de membros: os dois controles “Editar permissões” abriram um modal de sugestão, sem alterar acesso. Por isso, esta entrega não apresenta esses controles como editor funcional nem infere categorias de permissão; a administração de acesso continua usando o RBAC Orbit existente.

Na simulação ROOT, equipes, especialidades, profissionais e serviços também têm exemplos sintéticos somente de leitura, disponíveis apenas quando a permissão de leitura do domínio está presente. O exemplo de serviço não representa preço, código TUSS, protocolo, recomendação ou habilitação clínica. A equipe demonstrativa não concede papéis ou permissões.

## Validação

- `gastro-clinic.plugin.spec.ts`: 30/30 aprovados em 24/11/2026; inclui o catálogo versionado de equipes, permissão própria e validação do vínculo profissional por produto e estado.
- `records.spec.ts`: 27/27 aprovados em cada um dos seis runtimes (162 execuções); `rules.spec.ts` canônico: 2/2 aprovados.
- `ownership.spec.ts`: 6/6 aprovados em cada runtime (36 execuções), incluindo prova de que o serviço persiste somente o título genérico e cifra o nome submetido.
- TypeScript das APIs e TypeScript/ESLint da tela compartilhada de registros passaram nos seis runtimes; ESLint dos arquivos Core projetados e do plugin Gastro também passou. `shared check` e compatibilidade dos seis plugins passaram.
- Não houve acesso a banco, alteração de dados, inicialização de serviços ou validação visual assistida nesta mudança.
