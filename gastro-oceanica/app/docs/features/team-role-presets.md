# Modelos de perfis administrativos

A tela de acessos oferece modelos iniciais para equipes, recepção administrativa, financeiro, estoque e relatórios. Cada modelo preenche o formulário existente; a pessoa administradora ainda revisa e salva o perfil explicitamente. Os modelos não atribuem perfis a usuários nem substituem o RBAC do Orbit.

Os modelos são limitados às permissões já declaradas pelos plugins:

- Financeiro: consulta ou consulta e operação.
- Estoque: consulta e operação.
- Relatórios administrativos: consulta.
- Equipes: consulta da Gastro e escrita somente no catálogo organizacional `team_catalog`.
- Recepção: cadastro de pessoas atendidas, agendamentos, lista de espera e bloqueios, sem permissões clínicas.

O cadastro organizacional de equipes está disponível em `gastro-clinic/team_catalog`, mas não existe regra observada que vincule equipe a permissões clínicas. O modelo de equipes não altera essa decisão. O contrato compartilhado de registros permite uma ACL backend por campo; no cadastro de pessoa atendida, antecedentes clínicos, cirúrgicos e familiares, e hábitos exigem as permissões `plugin.gastro-clinic.clinical.read` e `plugin.gastro-clinic.clinical.write`. Os valores continuam criptografados em repouso. Sem a permissão de leitura, a API os omite; sem a de escrita, a API rejeita alterações e preserva o valor existente em edições de outros campos. O título persistido e o histórico desse cadastro são projetados como “Pessoa atendida”, enquanto a interface mostra o nome cadastral apenas pelo campo autorizado já existente.

Essa capacidade não atribui permissões a nenhum papel nem cria autoridade institucional. Uma instituição deve decidir quem recebe essas permissões antes de configurar um perfil. Ocultar campos na interface é apenas usabilidade; o backend é a fronteira de segurança. Os demais campos cadastrais ainda seguem a permissão normal do plugin, portanto este controle, sozinho, não define uma matriz completa de recepção ou de equipe clínica.

O `gastro-clinic` agora declara permissões globais de escrita por tipo de registro. Os 15 tipos ainda mantêm `plugin.gastro-clinic.write` em `managePermission` para que grants existentes continuem funcionando; esse grant legado segue amplo. O novo preset **Recepção · Cadastros e agenda** não inclui essa permissão: concede a permissão de navegação/leitura do plugin e leitura/escrita administrativa somente para pessoas atendidas, agendamentos, lista de espera e bloqueios de horário. Os demais registros continuam sujeitos às ACLs por registro e não ficam visíveis só por causa de `plugin.gastro-clinic.read`. A autorização de antecedentes de saúde continua separada em `clinical.read`/`clinical.write`; o preset não as concede. Também não concede edição de atendimentos, profissionais, catálogos, modelos, finanças ou estoque.

O preset apenas preenche o formulário existente e exige revisão e salvamento explícito por uma pessoa administradora; não atribui o perfil a usuários. As permissões granulares são globais, como os grants legados de `managePermission`; uma futura necessidade de restringi-las por workspace exige um contrato próprio. Papéis clínicos continuam sujeitos à política institucional validada.

Os identificadores dos modelos não podem sobrescrever perfis existentes. A autorização efetiva continua sendo validada pelo serviço de acesso do Orbit no backend.
