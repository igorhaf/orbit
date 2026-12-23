# Prompt inicial (copiar no Codex)
Selecione GPT-6 Luna / High / Standard. Extraia o ZIP completo em pasta separada, por exemplo `/home/meada/projetos/orbit-goal-v4`, ao lado do repo, sem sobrescrever o repositório, configurações ou skills locais.

```text
Inicie o GOAL 003 Modular V4. O repositório é /home/meada/projetos/orbit; localize o pacote extraído ORBITA_GOAL_003_MODULAR_V4 e use seu GOAL_003_PRINCIPAL.md, AGENTS.md atualizado e REGRAS_DO_PACOTE.md. Preserve o AGENTS.md vigente e customizações do repo; concilie apenas incompatibilidades comprovadas, sem sobrescrita automática.

Meu modelo inicial é GPT-6 Luna / High / Standard. Autorizo somente B00, preparação, correção e validação integral do pacote, sem alterações no produto. Gere o despacho inicial, confirme minha autorização, execute B00 com scripts locais e entregue o checkpoint e o roteiro de como testar. Preserve todos os checkpoints V3 e evidências anteriores.

Ao terminar, calcule o próximo Goal elegível e mostre modelo, ID/versão, esforço e velocidade, arquivo, roteiro de teste, pendências e PARADA. Após eu mudar a configuração, basta minha retomada explícita (despausar/continuar) para autorizar aquele despacho. Não troque de modelo automaticamente, não exija retorno intermediário para Luna e não carregue toda a conversa. Se o modelo efetivo não estiver disponível nos metadados do cliente, trate meu continuar como atestado manual de seleção, sem alegar detecção automática. Se divergência for conhecida, pare.

Execute somente uma etapa por autorização. Priorize reuso de evidências, scripts determinísticos, estabilidade e documentação em Data Doc/. Não prossiga sem um checkpoint válido e instruções concretas de conferência.
```

Após cada parada: selecione o modelo/versão/esforço/velocidade anunciado e despause ou envie **continuar**. Se abrir sessão nova, escreva: “Continue o GOAL 003 Modular V4; leia GOAL_003_PRINCIPAL.md do pacote e DESPACHO_ATUAL.json em Data Doc/GOAL_003_MODULAR_V4. Confirmo a configuração indicada.” Não reenvie todos os Goals.
