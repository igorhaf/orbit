# Prontuário Gastro Oceânica — regras derivadas do mapeamento iClinic

O prontuário é o fluxo central do Gastro. Este contrato foi consolidado dos documentos `07_PRONTUARIO/{README,funcionalidades,campos_validacoes,regras_negocio,fluxos,permissoes,variantes}.md`, do catálogo `91_REGRAS_NEGOCIO/catalogo.md` e do modelo/jornadas relacionados em `/home/meada/projetos/iclinic/mapeamento_iclinic/`. A pasta registra 39 estados sanitizados; capturas e estados de UI não provam comportamento geral do servidor.

## Regras observadas na fonte

Use os IDs de regra para rastrear a origem. “Observada” vale somente para a condição e o escopo descritos no catálogo original.

| ID | Regra observada | Limite registrado na fonte |
| --- | --- | --- |
| RN-PRONTUARIO-001 | O prontuário apresenta Histórico de Consulta, Tabela de acompanhamentos e Prescrições. | Interface da sessão e perfil administrador observados; não prova autorização do servidor nem que cada aba carregue. |
| RN-PRONTUARIO-002 | Iniciar atendimento é ação separada de ler o histórico. | A transição foi explorada somente em fixture sintética. |
| RN-PRONTUARIO-003 | A Tabela de acompanhamentos exibiu falha e “Tentar novamente” apesar de GET/200. | Causa desconhecida; não tratar como lista vazia nem inventar resultado. |
| RN-PRONTUARIO-004 | Antecedentes clínicos, cirúrgicos, familiares e hábitos aparecem em editores; alergias e medicamentos em uso também aparecem. | Foram vistos aviso de autosalvamento e controles; o aviso sozinho não comprova persistência. |
| RN-PRONTUARIO-007 | É possível adicionar e remover uma tag sintética do prontuário e confirmar após recarga. | Uma tag e uma fixture; não comprova catálogo compartilhado ou acesso de outros papéis. |
| RN-PRONTUARIO-008–011 | Os quatro campos de antecedentes aceitam marcador sintético, persistem e podem ser limpos; houve readback após recarga. | Valores de teste eram não clínicos; 008–011 são evidência por campo, não regra médica. |
| RN-PRONTUARIO-012 | Atendimento sintético pode ser iniciado e finalizado sem assinatura, com estado persistido após recarga. | Não comprova outras transições, concorrência, edição ou reversão. |
| RN-PRONTUARIO-013 | A aba Prescrições navega por `tab=prescricoes`. | GET/200 manteve “Últimos diagnósticos” e retry; nenhum formulário ou prescrição foi observado. |
| RN-PRONTUARIO-014 | Histórico clínico mostra Baixar PDF, Imprimir e Compartilhar. | As ações não foram executadas; efeitos e conteúdo não foram verificados. |

## Configuração de seções e campos

As regras RN-MODELO-001–010 registram um editor de configuração do prontuário e os limites das comparações. A fonte observou 14 tipos: texto curto, texto longo, numérico, cálculo de IMC, verdadeiro/falso, escolha única, múltipla escolha, data, busca em tabelas, orçamento, cálculo DPP/IG, curva de crescimento, prescrição de óculos e odontograma. Observou ainda sete blocos originais na seção Atendimento, configuração de unidade/casas decimais para número, alternativas de múltipla escolha, fonte da busca em tabelas, escolha de tabela para orçamento, criação manual de seção/campos e comparações de configuração restritas aos perfis/CBOs listados no catálogo.

RN-MODELO-010 registra igualdade observada em cinco páginas de configuração para três perfis reautenticados indicados. Seu próprio limite exclui generalização para atendimentos, permissões de outros usuários e modelos do cadastro inicial.

O mapeamento comparou configurações existentes em CBOs selecionados e as encontrou iguais nessas comparações; isso não prova uniformidade para todos os CBOs. As experiências locais de configuração não salvas foram descartadas por recarga. Tipos ou campos presentes visualmente não implicam regra de validação no servidor.

As regras do catálogo acima são observações do iClinic, não garantias de comportamento do Orbit. No Orbit, o editor atual mantém modelos como rascunhos versionados com prévia local; não há publicação, submissão de resposta nem vínculo automático do modelo a atendimento. A prévia de IMC faz somente cálculo matemático e não classifica, recomenda ou diagnostica. Tipos especializados sem interação confirmada permanecem como prévia/placeholder, conforme `clinical-form-templates.md`. Essas são decisões de implementação do Orbit, não regras atribuídas ao iClinic.

## Fluxos derivados e mapeamento Orbit

- **Histórico:** continua sendo a leitura longitudinal do prontuário. Não deve depender de iniciar um atendimento.
- **Antecedentes:** os campos e a semântica observados permanecem separados. A implementação os protege como dados sensíveis, com permissões clínicas e criptografia de campo. Alérgias e medicamentos aparecem na fonte, mas o catálogo original não demonstra suas opções, seleção ou persistência; não inventar listas nem salvar texto como se a regra estivesse confirmada.
- **Tags:** escopo por prontuário/pessoa, com adicionar/remover e readback; não compartilhar catálogo entre pessoas sem evidência.
- **Atendimento:** começa em andamento e pode finalizar sem assinatura no caso observado. O Orbit implementa esse ciclo mínimo como registro versionado e imutável após finalizar, ligado à pessoa e ao profissional ativos do mesmo workspace. A fonte não comprova cancelamento, reabertura, assinatura, adendo, concorrência ou ligação automática à agenda.
- **Acompanhamentos:** conservar estado de erro e retry quando a leitura falhar; não fabricar conteúdo nem declarar inexistência da função.
- **Prescrições:** conservar a aba e a rota observadas. A fonte não mostrou formulário, campos, catálogo, validações ou emissão; não criar medicamento, posologia, assinatura ou envio por inferência.
- **PDF, impressão e compartilhamento:** a fonte comprova somente os controles visíveis. Não gerar, imprimir ou enviar conteúdo sem contrato próprio comprovado.

Na interface Orbit, as três abas reproduzem os rótulos observados em RN-PRONTUARIO-001. O Histórico lista apenas registros `encounter` autorizados e existentes no workspace; o rótulo do estado segue o ciclo implementado em RN-PRONTUARIO-012. Essa representação técnica é própria do Orbit e não afirma equivalência com a tabela longitudinal do iClinic. As abas Acompanhamentos e Prescrições informam a lacuna de evidência; não simulam a falha de tela de RN-PRONTUARIO-003 como regra de produto e não inventam formulários.

O detalhe da pessoa atendida oferece **Iniciar atendimento** separado da leitura do histórico, com seleção de profissional ativo do mesmo workspace. O servidor revalida vínculo, permissões e estado; a criação usa o registro versionado existente e começa em `in_progress`. ROOT em simulação não recebe ação de escrita. Ao final de 25/11/2026, o workspace Gastro `Unidade Gastro Oceânica · Demonstração` contém uma pessoa, um profissional e um atendimento marcados por códigos `GO-DEMO-*`. São fixtures sintéticas, criadas pelo fluxo normal da API; o telefone é um valor nulo de demonstração e o atendimento não contém anotação clínica, diagnóstico ou prescrição. Não reutilizar essa fixture como cadastro real.

## Regras ainda inferidas ou não verificadas

`RN-INFERRED-005` mantém desconhecidos campos e transições de atendimento além de iniciar/finalizar sem assinatura, inclusive reabertura/cancelamento, concorrência e reversibilidade. `RN-INFERRED-006` mantém conteúdo, intervalo, destino e efeitos de PDF/impressão/compartilhamento desconhecidos. `RN-INFERRED-029` não encontrou editor/ciclo acessível de evolução ou nota. `RN-INFERRED-030` não encontrou formulário de prescrição. `RN-INFERRED-041` não encontrou formulário/ciclo funcional para acompanhamentos e observou erro com retry.

Essas lacunas pertencem às respectivas ações, não bloqueiam cadastro, histórico, antecedentes, tags, navegação ou o ciclo de atendimento já demonstrado. A implementação deve manter cada item com seu estado de evidência e não substituir a fonte por regras hipotéticas.

## Permissões, privacidade e desenvolvimento

No mapeamento original, leitura da interface foi observada na conta Administrador da conta; escrita e comparação entre papéis não foram testadas em geral. O Orbit aplica seu RBAC e escopo de workspace independentemente dessa observação: nenhum papel recebe permissão clínica automaticamente. Dados demonstrativos são sintéticos. ROOT simulado permanece somente leitura e não consulta registros reais. Campos sensíveis falham fechados quando a chave de criptografia não está configurada.

## Prontuários como cards no Orbit

A lista principal de prontuários é apresentada como cards. Criar, abrir para consulta/edição e executar ações relacionadas ao domínio usa modais, preservando os formulários e as autorizações do plugin clínico. A apresentação em card não cria outro prontuário nem altera a versionação da fonte clínica.

`gastro-clinic` é dono do registro `patient`, dos schemas, das regras administrativas e clínicas, dos campos sensíveis e das permissões. O plugin Orbit `record-cards` pode associar a esse registro um quadro/cartão de colaboração e oferecer recursos genéricos como comentários, checklists e prazos. Esse conteúdo deve servir apenas ao acompanhamento administrativo; não deve duplicar dados clínicos ou ser usado como histórico, prescrição, evolução ou decisão assistencial. A autorização do quadro herda a leitura do registro e exige, para qualquer escrita, permissão efetiva no `record-cards` e no prontuário de origem.

O aviso na interface reforça essa finalidade administrativa, mas não identifica semanticamente dados clínicos digitados em qualquer texto livre. Não trate o aviso como filtro ou garantia de prevenção: use o prontuário autorizado para conteúdo assistencial e mantenha comentários, checklists e anexos do quadro restritos a tarefas administrativas.

Prontuários, dados e regras são isolados por perfil e unidade/workspace. A UI não substitui revalidação no backend. ROOT em simulação não pode criar ou editar prontuário nem escrever no quadro vinculado. Use subplugins Gastro somente para capacidades de domínio independentes; lista, modal e colaboração genérica ficam nas capacidades compartilhadas do Orbit. Valide compatibilidade no Forge antes de projetar alterações comuns nos runtimes.

O ator que cria o prontuário é seu proprietário para as operações de registro. Permissões administrativas globais não concedem leitura ou escrita nos prontuários de outros perfis; a colaboração exige concessão explícita e limitada ao registro. A lista de profissionais atribuídos é informação administrativa e, por si só, não cria acesso ao prontuário. ROOT em simulação continua sujeito ao mesmo isolamento e só lê as fixtures demonstrativas autorizadas.

Quando há mais de uma unidade ativa e autorizada, a tela explicita a unidade selecionada e limita a lista de prontuários e profissionais àquele escopo. O cadastro ROOT de Unidades / Filiais mostra a quantidade de prontuários e profissionais ativos e oferece acesso direto aos cadastros da unidade. No card e no detalhe do prontuário, os profissionais responsáveis aparecem como vínculo administrativo; nomes só são exibidos quando o ator também pode consultar o cadastro profissional. O vínculo é salvo no campo versionado `assigned_professional_ids`, validado contra profissionais ativos da mesma unidade, e nunca concede acesso ao prontuário.

## Navegação lateral clínica

No Gastro, as áreas que ocupavam Inbox e Coleções são substituídas, respectivamente, por **Últimos prontuários** e **Próximas consultas**. São projeções somente de leitura, pertencentes aos plugins base `gastro-recent-records` e `gastro-upcoming-appointments`, dependentes de `gastro-clinic` e `gastro-units`. A primeira ordena prontuários acessíveis pela última alteração; a segunda lista agendamentos autorizados nos próximos 30 dias. A UI mostra apenas título fixo do prontuário, data, unidade e estado/hora da consulta. O backend continua usando as autorizações do serviço de registros e limita unidades pelo contexto do ator. Essas listas não criam cards, não duplicam conteúdo clínico e não concedem acesso por aparecerem na navegação.

Quando o ator tem acesso a mais de uma unidade ativa, o sidebar mostra um seletor acima dos acessos clínicos, inicialmente em **Todas as unidades**; escolher uma unidade filtra as duas listas. A lateral mantém as duas projeções visíveis ao mesmo tempo e carrega até dez prontuários recentes, com link para a lista completa. Com apenas uma unidade autorizada, a consulta já fica limitada a ela e o seletor é omitido. Os endpoints revalidam a unidade solicitada contra o catálogo autorizado do ator.

## Fonte e precedência

Fonte de referência local: `/home/meada/projetos/iclinic/mapeamento_iclinic/07_PRONTUARIO/` e `91_REGRAS_NEGOCIO/catalogo.md`. Preserve IDs e classificação original em futuras atualizações. Evidência nova substitui hipótese apenas no escopo demonstrado, conforme a regra de precedência do catálogo; nunca amplie uma observação visual para uma regra geral do servidor sem a evidência correspondente.

## Cadastro do paciente, histórico e agenda

Na lista **Pacientes**, a ação **Cadastrar paciente** abre o formulário administrativo existente. Cada cartão identifica o paciente e seu prontuário. **Cadastro do paciente** reúne os dados administrativos, enquanto **Histórico de consultas** e **Agendamentos** apresentam registros vinculados em seções próprias. O formulário está descrito em [Cadastro administrativo de pessoas atendidas](patient-registration.md).

O histórico inclui somente atendimentos `encounter` concluídos, com estado, versão e data de criação do registro (`created_at`). Essa data identifica o registro e pode diferir do dia da consulta. Agendamentos vêm de `appointment` e mostram data e hora de início (`starts_at`) e estado da agenda. Um agendamento marcado como atendido continua na agenda e não entra no histórico por si só. As duas seções usam os rótulos de estado do catálogo e exibem apenas metadados.

As leituras autenticadas são feitas na unidade selecionada. O serviço verifica a permissão por registro e a tela confere o tipo, a unidade e o vínculo com o cadastro aberto. Cada seção informa falhas de leitura separadamente. A API limita a resposta a 100 registros autorizados recentes por tipo antes do filtro local por paciente. A tela informa quando esse limite é alcançado. Uma contagem vazia descreve os registros disponíveis para o perfil na resposta, pois a API omite linhas sem permissão.
