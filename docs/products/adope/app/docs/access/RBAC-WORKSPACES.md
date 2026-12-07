# Acessos da Adope

A Adope não oferece Grupos nem compartilhamento por Grupos. A página `/access` administra usuários, perfis, privilégios e exceções individuais. As rotas `/workspaces`, `/access/groups` e as rotas genéricas de quadros e compartilhamento não estão disponíveis no produto.

O runtime mantém o contrato técnico comum de autenticação e RBAC. Na Adope, perfis globais e exceções individuais determinam os privilégios efetivos; registros legados em `access_groups` não concedem acesso. A API responde 404 a operações de leitura ou escrita de Grupos.

- **ROOT:** mantém acesso integral e administra as contas.
- **Administrador:** administra usuários, perfis e privilégios, conforme suas permissões.
- **Usuário:** acessa as funções de publicação e contatos concedidas pelo perfil e pelas exceções individuais.

A simulação ROOT continua somente leitura e mostra a persona e os exemplos fictícios do perfil. Ela não apresenta Grupo demonstrativo na Adope. Identificadores técnicos genéricos do runtime são preservados por compatibilidade e não constituem uma funcionalidade de produto.
