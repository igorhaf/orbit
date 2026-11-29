# Produto Orbit: Orbita Control

Este diretório pertence ao monorepo Orbit. A branch ativa é unicamente main; não inicialize um repositório dentro deste produto nem crie branches por ambiente. Siga também as instruções da raiz do monorepo.

Edite capacidades comuns nas fontes canônicas em packages e sincronize as projeções pelo comando shared. Regras exclusivas deste produto pertencem a plugins próprios ou filhos com dependências explícitas. Preserve compatibilidade entre plugins e o isolamento de banco, dados, portas e configuração.

A simulação ROOT precisa oferecer contexto demonstrativo para cada papel global do catálogo, inclusive papéis novos e papéis de plugins. Use fixtures de domínio próprias, mantenha sessão e auditoria do ROOT, não consulte dados reais e faça rotas sem fixtures falharem fechadas; até a escrita segura existir, a simulação é somente leitura. Consulte docs/profile-simulation.md e inclua essa cobertura na revisão do produto.

O gerador marca produtos como `assistive-only` por limite máximo, mas Orbita Control não instala nem expõe IA de qualquer tipo: mantenha `ai` desativado, não registre Codex nem executores, e trate economia de tokens como telemetria observada. Não reintroduza agentes, skills ou permissões de escrita/execução na configuração `.orbit`; mantenha somente `filesystem.read`.

Não inicie, pare ou reinicie serviços automaticamente; operações de ciclo de vida e deploy dependem de pedido explícito. Use o perfil e app/.orbit/runtime.json deste produto para selecionar endpoints de validação.

Provisionamento no Control só gera scaffold de produto sob `products/` usando Workspace como base, cadastra-o como monitoramento-only e chama a API autenticada do Workspace para quadros. Não instale dependências, aplique migrations, inicie serviços, nem conecte diretamente aos bancos de outros runtimes. Use credenciais do Workspace exclusivamente por configuração de servidor e nunca as exponha na interface ou logs. `spider-operations` acompanha o Forge sem Codex/IA no Control; rastreio e assistência ficam em Forge/Workspace.
