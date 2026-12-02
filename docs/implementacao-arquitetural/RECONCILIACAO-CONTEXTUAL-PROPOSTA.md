# Reconciliação contextual de demandas

Este documento descreve o fluxo de reconciliação contextual do chat Codex no Workspace. A implementação atual combina busca lexical/hierárquica no banco, proposta pelo Forge, revisão seletiva com recuperação alternativa e validação de revisão antes das escritas. O manifesto é um fingerprint retornado ao chat, não um ledger durável.

```mermaid
flowchart TD
  U[Usuário e pedido] --> A[Workspace: autenticação, ambiente e autorização do quadro]
  A --> H[Memória recente limitada e não confiável]
  A --> C[Catálogo autorizado: cards ativos e arquivados, revisões e relações]
  H --> R[Recuperação local lexical e por relações]
  C --> R
  R --> K{Até 40 candidatos iniciais?}
  K -->|Não| X[Proposta inicial e revisão ampliada por risco]
  K -->|Sim| P[Carregar conteúdo atual necessário]
  X --> P
  P --> M[Fingerprint: ambiente, solicitação e revisões dos candidatos]
  M --> F[Forge: IA propõe operações estruturadas]
  F --> V[Validar IDs, permissões, estado e revisões]
  V --> Q{Criação, arquivo, volume alto ou overflow?}
  Q -->|Sim| S[Busca alternativa: títulos, listas e relações]
  S --> T{Evidência suficiente?}
  T -->|Não| Z[Apresentar pendências para revisão]
  T -->|Sim| W[API Workspace aplica operações com revisão esperada]
  Q -->|Não| W
  W --> O[Histórico imutável, arquivo lógico e bloqueio de execução]
  O --> B[Chat: links, trechos e versões dos cards]
  R --> E[Métricas de cobertura e custo]
  F --> E
  S --> E
```

O RAG local recupera candidatos; a API reautoriza e consulta os registros atuais. A consulta inicial inclui busca lexical, cards arquivados e expansão recursiva por relações de contexto/hierarquia no mesmo quadro. Para revisão, uma consulta alternativa considera correspondência no título, listas dos candidatos e relações adjacentes, enviando até 120 resumos curtos. A revisão pode identificar IDs ausentes; o Workspace carrega esses cards atuais, refaz o plano uma vez e repete a revisão. IDs fora do quadro, mais de 80 candidatos completos, índice acima de 120 ou nova omissão bloqueiam a escrita.

O fluxo envia no máximo 40 candidatos à proposta inicial e 80 após expansão. A revisão por IA é acionada para criação, arquivamento, oito ou mais mudanças e overflow inicial. Não há embeddings semânticos nem reutilização automática do manifesto/recuperação 07A dos runs de desenvolvimento. O fingerprint e a contagem de candidatos são mostrados no chat, mas não há ledger durável de execuções ou medição de tokens faturados: o gateway atual retorna texto sem métricas do provider. A revisão é probabilística; seus candidatos alternativos podem omitir relações que não apareçam em título, lista ou vínculos existentes.

A avaliação deve comparar tarefas equivalentes com cards afetados previamente identificados e medir omissões, alterações indevidas, duplicatas, conflitos e tokens efetivamente reportados pelo provedor. Como o gateway ainda não informa uso de tokens, não há percentual de economia comprovado para este fluxo.
