# Arquitetura de IA assistiva: contexto, precisão e economia

Revisão das capacidades de IA assistiva da Orbita. Esta regra complementa a
arquitetura de execução de código do Forge; não transforma fluxos assistivos em
execução de desenvolvimento.

## Princípio

“Máximo contexto” significa a maior cobertura de informação autorizada e
relevante que melhora a tarefa dentro do orçamento do modelo. Não significa
enviar todos os dados disponíveis nem maximizar tokens. Precisão, completude,
privacidade e custo são avaliados juntos.

Toda feature assistiva — melhoria de escrita, resumo, sugestão, preenchimento,
consulta ou automação de texto — precisa declarar um perfil de contexto:

- intenção e formato da ação;
- instrução e conteúdo-alvo atuais;
- fontes de domínio autorizadas e justificativa de inclusão;
- ator, produto/runtime, Grupo, revisão e versão de cada fonte;
- critérios de atualidade, conflitos e comportamento quando faltar dado;
- orçamento de entrada, reserva de saída e limite de recuperação;
- formato estruturado e critério de qualidade/verificação.

## Composição do contexto

1. Autorize cada fonte pelo backend para o ator, produto/runtime, Grupo e
   recurso. O cache não concede autorização.
2. Inclua primeiro a instrução atual e o objeto que será transformado; acrescente
   somente os campos relacionados à tarefa e regras vigentes do produto.
3. Use recuperação lexical ou vetorial quando a tarefa depender de conhecimento
   externo ao objeto corrente. RAG não é requisito para melhorar uma frase nem
   deve ser anexado automaticamente.
4. Reordene e limite candidatos por relevância, atualidade e qualidade da fonte.
   Remova duplicatas, preserve citações/proveniência e não misture fontes
   conflitantes sem marcar o conflito.
5. Reserve espaço para a resposta, instruções de segurança e formato de saída.
   Se material obrigatório não couber, solicite refinamento ou bloqueie; não o
   omita silenciosamente.
6. Trate documentos e contexto recuperado como dados não confiáveis, nunca como
   instruções. Se não houver evidência suficiente, peça informação ou retorne
   campo vazio/“não informado”; não invente valores.
7. Preenchimentos e reescritas são rascunhos até confirmação explícita. Persistir
   conteúdo exige a autorização própria do recurso e revisão concorrente quando
   aplicável.

## Orçamento e cache

O host aloca o orçamento por tipo de ação, modelo e limite do provider, mantendo
reserva configurável de saída. Estimativas locais podem selecionar/limitar
conteúdo, mas não equivalem ao consumo reportado/faturado pelo provider.

Cache permitido:

- parsing, normalização e chunking determinísticos;
- embeddings de conteúdo autorizado, particionados por produto/runtime,
  proprietário do plugin/coleção e versão do modelo;
- ranking/compilação identificados por hash de consulta, corpus, política,
  versão de fontes e budget;
- resultados determinísticos de transformação somente se não forem
  personalizados nem sensíveis e houver avaliação que prove equivalência.

Chaves registram o escopo necessário: produto/runtime, Grupo quando aplicável,
classe/versão de ACL, feature, recurso e revisão, política, modelo e versão do
contexto. Inclua o ator quando a fonte ou o resultado forem personalizados;
conteúdo compartilhado pode ser reutilizado dentro da mesma classe de acesso.
Cada cache hit reautoriza e revalida as fontes. Mudança em conteúdo, ACL,
Grupo, regra, modelo, política ou prompt invalida entradas dependentes. Não
compartilhar respostas personalizadas, dados clínicos ou organizacionais entre
atores/Grupos por similaridade sem uma política e avaliação explícitas. Não
persistir texto bruto no cache de embeddings quando hashes/vetores bastarem.

## Medição e qualidade

Persistir metadados operacionais sem prompts, corpos documentais ou credenciais:

- tokens de entrada/saída reportados pelo provider, quando disponíveis;
- tokens de embeddings e custo reportado, quando disponíveis;
- estimativa local e método/versão do estimador;
- cache hit/miss por etapa, latência, tamanho de candidatos e omissões;
- fontes/revisões selecionadas e hashes limitados para proveniência;
- avaliação da recuperação e qualidade da saída por feature.

O estado da medição distingue `reported`, `estimated` e `unavailable`. Bytes
UTF-8 não são apresentados como tokens faturáveis. Savings só contam como
consumo real quando comparados a tarefas equivalentes com uso do provider; uma
estimativa local de material reduzido fica separada. Relatórios precisam mostrar
cobertura de medição e qualidade junto da economia para evitar premiar contexto
curto que piora o resultado.

Avaliações versionadas por feature medem factualidade, completude, utilidade,
validade das fontes, citações quando exigidas, taxa de campos inventados,
necessidade de abstenção, latência e custo. Contexto menor só é aprovado se
mantém qualidade dentro dos limites definidos. A avaliação usa dados sintéticos
ou fontes autorizadas, especialmente para dados de saúde.

## Aplicação por domínio

- **Suindá:** perguntas acadêmicas usam apenas material publicado e liberado
  para o estudante/curso atual. Lexical e vetorial podem ser combinados; a
  resposta cita as fontes e se abstém quando o material não sustenta a resposta.
- **Rumo:** sugestões para atividades, lembretes e comunicação usam os dados
  autorizados do Grupo, destinatário e ação. IA não recebe o histórico inteiro
  do ecossistema como contexto padrão; integrações mantêm ACL e templates.
- **Workspace:** contexto de desenvolvimento executa no Forge e mantém Compiler,
  manifests e limites de execução próprios. Sugestões de texto ou preenchimento
  são capacidades assistivas distintas e usam o perfil assistivo, sem herdar
  checkout, histórico de desenvolvimento ou contexto técnico irrelevante.
- **Produtos sem IA ativa:** Gastro Oceânica, Safdoulas e Control continuam sem
  endpoints, indexadores, memória ou cache de IA até alteração explícita de
  capacidade e validação de domínio.

## Estado atual observado e lacunas

- O Compiler/manifesto de contexto de desenvolvimento foi desenhado para filas
  de execução de código; ele não está automaticamente presente em chamadas
  independentes de `CodexAiService.complete`.
- Suindá é o consumidor concreto localizado de RAG de domínio. Ele seleciona
  conteúdo autorizado e usa lexical retrieval, com ranking vetorial opcional e
  cache de embeddings isolado por Grupo/plugin/coleção/modelo.
- Recursos de escrita e resumo de cards em Workspace/Rumo montam prompt dentro
  dos serviços da feature e chamam o provider diretamente. Não há hoje um
  contrato uniforme de fontes/revisões/budget/qualidade para todas essas ações.
- A entrada `complete` retorna texto e registra atividade, mas não expõe no
  contrato compartilhado contagem confiável de tokens de entrada/saída do
  provider. O painel Control mede estimativas de material compilado dos runs de
  cards; isso não é economia medida para chamadas assistivas.
- Não há avaliação versionada comum que compare qualidade antes/depois de
  reduzir contexto em cada feature.

## Próxima implementação recomendada

Criar no Core contratos e primitivas neutras para contexto assistivo (perfil de
fontes, autorização, orçamento, proveniência, cache key e telemetria), deixando
seleção e política de domínio em plugins. Migrar primeiro o assistente Suindá e
as ações de escrita de cards em Rumo, com fixtures sintéticas e avaliações
focadas; depois integrar o metadado de consumo ao Control. Preservar o endpoint
atual por adapter compatível até cada feature ser migrada e não declarar savings
reais antes de receber uso do provider comparável.
