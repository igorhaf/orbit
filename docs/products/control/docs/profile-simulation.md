# Simulação ROOT de perfis

Todo papel global registrado em `access_roles` recebe persona e contexto demonstrativo; não mantenha uma lista fixa de papéis. Inclua papéis genéricos e papéis definidos pelos plugins do produto.

## Regras

- O nome exibido pelo contexto demonstrativo vem da configuração `orbitProductName` do host, independente do namespace técnico `orbitContextRuntime`.
- Preserve o token/sessão e o ator ROOT para auditoria; aplique as permissões do papel selecionado à persona demonstrativa.
- Mantenha exemplos sintéticos no banco/workspace deste produto e nunca reutilize cadastros reais ou dados de outro ambiente.
- Cada perfil deve ver tarefas, registros e fluxos coerentes com suas permissões; plugins de domínio contribuem fixtures compatíveis sem duplicar o core.
- O perfil gerado mantém `aiPolicy: assistive-only` como limite superior, mas o Control não ativa nem expõe IA: `ai` permanece desativado, `codex-ide` e `software-development` não podem ser habilitados e as páginas de economia mostram apenas métricas observadas de outros runtimes.
- Faça rotas sem fixtures isoladas falharem fechadas. Mantenha a simulação somente leitura até que qualquer escrita esteja limitada às próprias fixtures.
- Não dispare integrações, notificações, envios ou efeitos externos. Personas de demonstração não autenticam nem aparecem como usuários reais.

## Critério de revisão

Percorra todos os papéis do catálogo, confirme que cada um recebe contexto e que fluxos indisponíveis seguem as permissões efetivas. Registre fixtures e limitações específicas do produto aqui. Atualize os contratos de plugins e o `orbitArchitecturePrompt` quando uma regra persistente mudar.
