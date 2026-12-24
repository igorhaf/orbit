# Roteiro da apresentação — Auditoria integral da Orbita

## Objetivo

Apresentar como a auditoria mapeia as capacidades da plataforma Orbita, relaciona cada feature a uma jornada de validação e conecta evidência técnica a valor e risco de negócio. O planejamento parte dos Goals arquiteturais executados. Para afirmar o comportamento atual de uma feature, indique a revisão e a evidência correspondente.

## Agentes e cruzamento das facetas

- **Agente técnico:** arquitetura observada, componentes, APIs, dados, permissões, recursos do kit, execução dos testes, falhas e correções.
- **Agente de negócios:** atores, problema atendido, regra de negócio, fluxo operacional, impacto, risco e critério de sucesso.
- **Integração:** cada slide de jornada cruza uma afirmação técnica com a necessidade de negócio correspondente. Divergência entre as facetas vira lacuna ou decisão explícita, não é escondida na narrativa.

## Demonstração compartilhada entre os agentes

Mostre o pedido de ajuste de prazo de uma ordem da Oficina Clara. O agente de negócios narra o compromisso assumido com o cliente. O técnico mostra a proposta da entrevista e a confirmação da revisão. Em seguida, mostre a mesma definição em arquivo Git e no banco, usando dados sintéticos. Ao apresentar uma divergência, mostre qual campo prevalece, a notificação, a decisão de conciliação e a retomada pela outra interface. Feche com a prova de que a ordem manteve o prazo aceito, o histórico e o controle de acesso. Vincule o caso a AUD-020, AUD-060 e AUD-080-C03.

## Sequência de slides

| Slide | Título | Faceta técnica | Faceta de negócios | Evidência necessária |
|---|---|---|---|---|
| 1 | Orbita: o sistema e a pergunta da auditoria | Escopo dos produtos, runtimes e interfaces incluídos | Quem usa a plataforma e que trabalho precisa realizar | Catálogo integral de escopo e fontes |
| 2 | Como a auditoria foi organizada | Identidades próprias, Goals, sub-Goals, Cards, prompts e kit | Como uma necessidade vira trabalho rastreável | Mapa e relações de origem/dependência |
| 3 | O kit que compõe cada etapa | Modelos/providers, agentes, skills, MCPs, scripts e compatibilidade | Por que cada recurso está disponível para aquele papel/ação | Inventário versionado e composição efetiva por execução |
| 4 | Projeto demonstrativo | Arquitetura mínima, dados sintéticos e limites do caso | Problema, atores e fluxo que o SaaS demonstra | Regras validadas e decisão do domínio escolhido |
| 5 | Da necessidade ao Card | Persistência, JSON/schema, revisão e contexto | Como preservar intenção e critérios sem duplicar fontes | Exemplo rastreável de Knowledge → Goal → Card/prompt |
| 6 | Jornadas por feature | Superfícies, APIs, permissões e estados | O fluxo real visto por cada papel | Rotas/ações, resultados esperados e observados |
| 7 | Evidência visual e funcional | Roteiros editáveis, execução por clique, asserts e artefatos opcionais | Como revisão pode repetir uma checagem e entender o resultado | Prompt versionado, resultado e mídia quando selecionada |
| 8 | O que falhou e como foi corrigido | Causa, mudança, regressões e cobertura afetada | Impacto da falha e efeito da correção no fluxo | Card ligado à jornada e provas antes/depois |
| 9 | Telemetria e economia calculadas pelo Orbita | Eventos internos, APIs, estado de medição e fórmula | Consumo e economia interpretáveis para operação | Dados internos autorizados, período, unidade, baseline e cálculo |
| 10 | Cobertura e lacunas | Matriz de features, evidências ausentes e riscos | O que está validado, parcial ou ainda sem conclusão | Matriz com status apoiado por evidência |
| 11 | Decisões e próximos passos | Contratos, migrações e dependências verificadas | Prioridade e impacto esperado | Goals/Cards relacionados e suas razões |
| 12 | Conclusão | Limites técnicos e resumo do estado verificado | Benefícios observados e riscos restantes | Síntese rastreável sem alegações não comprovadas |

## Regra de conteúdo

Cada jornada apresentada deve responder, em conjunto: **qual necessidade de negócio existe; qual comportamento técnico a atende; como foi exercitado; o que foi observado; qual evidência comprova isso; e qual lacuna permanece**. Diferenciar dado medido, estimativa, interpretação e decisão. Não expor prompts completos, respostas privadas, dados pessoais ou credenciais.

## Campos para completar com a auditoria

- Projeto demonstrativo escolhido e motivo: a confirmar após comparar cobertura.
- Número de features/jornadas: preencher a partir do inventário, não estimar.
- Execuções, screenshots e vídeos: incluir somente os artefatos selecionados e realmente produzidos.
- Telemetria/economia: usar apenas valores calculados pelo Orbita e registrar unidade, período, fórmula, baseline e cobertura.
- Falhas/correções: ligar cada caso ao Card, revisão, jornada e regressão correspondente.
