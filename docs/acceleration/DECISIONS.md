# Decisões de arquitetura

## Distribuição de fontes por projeções

Os seis runtimes usam builds isolados, imports locais e TypeScript com rootDir próprio. Foram adotados pacotes fonte com projeções determinísticas em cada aplicação. Existe um ponto de edição canônico, versão explícita e lock de conteúdo por consumidor. O build isolado continua autocontido e não depende da árvore externa do monorepo.

A promoção inicial usa igualdade exata de fontes genéricas. Arquivos distintos continuam como variantes dos runtimes até extração por contrato/adaptador; não são substituídos em massa. Alterações exclusivas de um produto devem continuar em plugins específicos ou filhos. A distribuição por fontes não afirma que todos os plugins tenham comportamento idêntico nem que todas as versões possíveis sejam compatíveis: o catálogo compara a composição concreta, e os contratos existentes são exercitados nas verificações.

## CLI local e conhecimento recuperável

As ferramentas de desenvolvimento usam Node.js e arquivos locais. O catálogo extrai metadados TypeScript sem importar a aplicação. A recuperação local usa BM25 e referências com hash; o RAG vetorial da aplicação continua separado e mantém suas permissões por workspace. Índices e evidências privadas não são publicados. Não há cobrança de embeddings ou serviço externo necessária para usar esse fluxo.

## Verificação proporcional à mudança

O grafo de imports, dependências de plugins e projeções escolhe verificações direcionadas. Mudança desconhecida usa cobertura conservadora. Cache só reaproveita comandos aprovados para as mesmas fontes e ambiente de execução identificado. Verificação obrigatória de cartão não pode ser removida por essa política.

Marcos executam cobertura mais ampla em sequência. Resultados de comandos e revisão funcional possuem estados distintos; fontes ou evidências alteradas invalidam a conclusão. Banco, integrações reais e renderização são validados no ambiente e com as autorizações apropriadas, sem iniciar serviços automaticamente.

## Governança de ambientes e agentes específicos

Workspace é a superfície gráfica e o registro de demandas, com quadros fixos de Core e Workspace. Todo desenvolvimento, inclusive do próprio Workspace, Forge e Core, é despachado e executado no Forge. O plugin visual Codex existe apenas em Workspace. Forge é a fonte de verdade e conciliação de plugins, subplugins e definições dos quadros técnicos; usa agentes específicos do alvo. Workspace é o único autorizado a criar/cadastrar ambientes, monitora todos (incluindo Forge) e administra demandas de instalação/remoção por ambiente sem conciliar fontes. Orbita Control foi descontinuado e não possui produto, runtime ou quadro.

Core é a base limpa sem plugins ou features de domínio, produzida das conciliações aprovadas no Forge; continua faixa/base sem runtime ou banco próprios. A pilha dedicada de memória/RAG/indexação/cache só é habilitada em produtos com IA, sempre com isolamento e reautorização. A cópia técnica atual do Workspace pelo gerador, o worker local de execução do Workspace e as sessões Codex locais ainda não correspondem ao alvo e permanecem lacunas que bloqueiam a conclusão da arquitetura.

Deploy do Workspace disparado por card exige runner Forge independente do processo-alvo, checkout e artefato imutáveis, health checks, troca de tráfego com rollback e migrações compatíveis expand/contract. A interface não deve prometer zero downtime antes de implementar e validar essa cadeia.

## IA assistiva por feature

Context Compiler, manifestos e Bridge para desenvolvimento não se aplicam automaticamente às sugestões de texto, resumo, preenchimento ou consulta. Cada feature assistiva seleciona fontes atuais e autorizadas, maximiza cobertura factual dentro do budget e usa RAG somente quando a tarefa precisar de conhecimento recuperável. Cache é determinístico, particionado e reautorizado por hit; não se compartilham respostas personalizadas entre atores/Grupos. Tokens reportados, embeddings, estimativas, latência, cache hits e qualidade são dimensões separadas. Só há saving real com consumo observado comparável e qualidade preservada. O contrato completo e as lacunas atuais estão em `docs/architecture/IA-ASSISTIVA-CONTEXTO-E-ECONOMIA.md`.

## Agentes e estimativas

Múltiplos agentes só são recomendados com tarefas independentes, escopos explícitos e expectativa documentada de economia de tempo e tokens após coordenação. O planejador escolhe a menor quantidade útil; o integrador continua responsável pela demanda completa. Os números do planejador são estimativas fornecidas. Métricas de execução registram apenas cronômetros reais e não permitem concluir economia causal sem comparar escopo e fases equivalentes.
