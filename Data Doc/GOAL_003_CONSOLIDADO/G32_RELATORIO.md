# G32 · WCX e autoria revisada por campo

O laboratório DEV do Workspace oferece refinamento intencional no Card. A pessoa revisa o diff, escolhe os campos, edita e confirma a versão que seguirá para o Forge de teste.

Passaram 36 testes em 32,04 s com PostgreSQL isolado, HTTP autenticado, revisão concorrente, revogação, histórico e execução da demanda aceita. A autoria usou regras locais, com zero chamadas externas. A inspeção visual em navegador está dispensada pelo operador.

## Autoria no Workspace DEV

A ação “Refinar com assistência” na rota /workspace/quadros/cards usa o seletor de perfis da biblioteca. BAA estrutura o problema, objetivo, resultado, regra e escopo a partir das linhas fornecidas. O usuário escolhe critérios de aceite e confirma a versão de negócio. TSA propõe especificação, componentes, interfaces, dependências, riscos e testes. QAA revisa lacunas e cenários. DSA exige evidência de interação para sugerir melhorias de usabilidade. Cada proposta distingue perfil, instância, fonte e revisão.

O formulário mostra texto anterior e proposto. Cada campo exige seleção e o aceite registra a revisão, os hashes e a decisão no histórico transacional. O descarte preserva o Card. A mudança de versão, orçamento ou acesso impede aceitar uma sugestão inválida. O contexto autorizado se limita aos campos da ação e referências pertinentes. Os limites locais são 14.000 bytes de entrada, 18.000 de saída e 24 solicitações por sessão, com expiração da proposta em 15 minutos. Esses valores medem dados e ações locais. O consumo faturado em provedores ficou sem medição.

## Execução e escopo

A confirmação de negócio e a revisão dos campos técnicos vinculam a evidência ao manifesto da demanda. O laboratório do Forge resolveu a equipe do G26, conferiu a versão e validou o resultado em DEV. Uma edição posterior invalida o vínculo para um novo envio. O ensaio cobre a cadeia local do Workspace ao Forge e mantém a separação do plugin Cards Base. O relatório de GOAL 004 referencia o contrato complementar. A aplicação no runtime operacional depende dos gates próprios.

## Continuidade

Continuidade reversível em GPT-6.2 Sol High Standard, por escolha expressa do operador no checkout. Ticket validado com confirmação contínua. Até segunda ordem o operador dispensou a homologação em provedores reais e as provas com intervenção pessoal. Ensaios DEV locais, sem promoção. P06/R10 permanece parcial. P07/R11 validado. O despacho segue para G33 após o fechamento Git.

Base `8d93ad35b69385b3cfc4b67b122dc569e2b5600c` na branch `feature/G32`. O commit do checkpoint é consultável por `git log -1 --format=%H -- Data Doc/GOAL_003_CONSOLIDADO/G32_CHECKPOINT.json`. O arquivo de evidências inclui os comandos, resultados, referências de dependências e hashes de entrada. Os comandos reproduzíveis constam no roteiro gerado.

## Arquivos alterados ou criados

- `Data Doc/COVERAGE_REPORT.md`
- `Data Doc/GOAL_003_CONSOLIDADO/DESPACHO_ATUAL.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G32_CHECKPOINT.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G32_COMO_TESTAR.md`
- `Data Doc/GOAL_003_CONSOLIDADO/G32_EVIDENCE.json`
- `Data Doc/GOAL_003_CONSOLIDADO/G32_RELATORIO.md`
- `Data Doc/GOAL_004_REPORT.md`
- `Data Doc/PROGRESS.md`
- `docs/acceleration/control.md`
- `tools/orbit/agent-library-workspace.mjs`
- `tools/orbit/agent-library.mjs`
- `tools/orbit/authoring-workspace.mjs`
- `tools/orbit/card-authoring.mjs`
- `tools/orbit/card-authoring.test.mjs`
- `tools/orbit/card-perspectives.mjs`
- `tools/orbit/card-workspace.mjs`
- `tools/orbit/feature-laboratory.mjs`
