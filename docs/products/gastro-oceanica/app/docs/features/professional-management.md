# Cadastro administrativo de profissionais

O tipo `professional` do plugin `gastro-clinic` mantém o nome e os vínculos operacionais usados por agendamentos, bloqueios e atendimentos. O formulário também aceita e-mail, CPF, celular, CBO informado, número do conselho, RQE e CNES, campos observados no perfil profissional sanitizado de referência.

Esses campos adicionais são opcionais. O CBO é texto informado pela instituição, protegido em repouso como os demais dados do perfil; não validamos o código contra catálogo oficial nem afirmamos validade ou credenciamento profissional. A referência mostra os controles, mas não comprova obrigatoriedade, validações de servidor, unicidade, emissão/consulta de registros ou integração com conselhos e cadastros externos. O protótipo limita-se ao formato de e-mail e aos tamanhos máximos locais. Não faz consulta externa nem declara validade profissional.

Nome, e-mail, CPF, celular, conselho, RQE e CNES são protegidos com o mecanismo de cifra do Orbit antes da persistência. A chave ausente mantém a escrita protegida bloqueada. `password` e `confirmPassword` observados no próprio perfil de conta não são copiados para o cadastro de domínio nem usados para alterar autenticação.

O registro profissional não concede permissões de usuário. `team` preserva o rótulo textual usado por registros anteriores; `team_id` vincula opcionalmente o profissional a uma equipe cadastrada e ativa no mesmo workspace. O cadastro versionado `team_catalog` pode ser administrado pela permissão `plugin.gastro-clinic.team_catalog.write`. Esse vínculo é organizacional: não concede permissões, não cria conta ou papel e não altera o acesso aos dados. A associação de papéis do Orbit continua sendo administrada no RBAC existente, sem regra automática por equipe. Só profissionais ativos habilitados para agenda podem ser usados pelos vínculos de agenda conforme as validações do plugin.

O cadastro permite associar até 100 convênios ativos do mesmo workspace ao profissional. Esse vínculo é organizacional e não comprova elegibilidade de uma pessoa atendida, cobertura de serviço, credenciamento, cobrança ou faturamento.

Os exemplos de simulação ROOT permanecem fictícios e somente de leitura. Não há envio de comunicação nem escrita em cadastro de usuário.

## Disponibilidade profissional

O tipo `professional_schedule` registra dias da semana, jornada e intervalo por profissional ativo, além de procedimento padrão, duração e preferências de retorno/exibição observadas em `/home/meada/projetos/iclinic/mapeamento_iclinic/04_PROFISSIONAIS/funcionalidades.md`. Cada profissional pode ter uma configuração versionada, ativável ou desativável pelo mecanismo de registros Orbit. A escrita exige `plugin.gastro-clinic.professional_schedule.write`; o perfil do profissional não concede privilégios da aplicação.

Os horários usam formato `HH:mm` e um fuso brasileiro explícito. Início deve anteceder o fim. Intervalo requer os dois horários, dentro da jornada, e só pode ser informado quando `has_lunch` estiver ativo. Profissional e serviço padrão precisam ser registros ativos do mesmo workspace.

As referências mostram os controles, mas não comprovam persistência nem efeitos. Decisão administrativa conservadora: quando há disponibilidade ativa, a API só aceita agendamento dentro dos dias, da jornada e fora do intervalo definidos; a checagem usa o mesmo lock por profissional das demais validações da agenda e falha fechado se não consegue ler a configuração. Sem disponibilidade ativa, o comportamento anterior permanece. A regra é prospectiva: não altera nem revalida registros já existentes ao salvar a configuração.

Na criação de agendamento, se o procedimento for deixado vazio, usa-se o procedimento padrão do profissional. Se o horário final for deixado vazio, calcula-se a partir da duração configurada; na ausência dela, usa-se a duração administrativa do serviço selecionado. Valores explicitamente informados prevalecem. Sem duração disponível, a criação exige horário final. Preferências de retorno/exibição permanecem informativas e não acionam recorrência, comunicação ou faturamento.

O contexto ROOT oferece uma disponibilidade fictícia e somente de leitura para perfis com consulta da Gastro. Ela não corresponde ao registro operacional e nunca permite gravar pela simulação.
