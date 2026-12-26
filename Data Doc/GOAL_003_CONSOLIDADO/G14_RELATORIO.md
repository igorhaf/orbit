# G14 · Comparação de JSON e histórico visual

## Estado parcial

O histórico autenticado de cartões agora oferece seleção de duas revisões e comparador reutilizável em árvore. O diff diferencia campos ausentes e null, mudanças de tipo, posições e IDs estáveis. A navegação conserva linhas distintas quando exclusões e movimentos compartilham índice. Mostra mudanças de ancestrais recolhidos, JSON bruto, pesquisa e filtro. Para textos longos, apresenta o trecho de linhas alterado. O host controla os dados entregues ao componente.

Quatro casos do algoritmo passaram, bem como uma renderização React dos controles e ancestral recolhido. TypeScript e lint focado passaram na projeção do Workspace. As projeções compartilhadas dos quatro runtimes passaram shared check. O teste de renderização não comprova interação.

## Pendências

- Navegador interativo desautorizado neste host após travamento. A renderização SSR não prova interação, sincronização de rolagem, responsividade ou contraste. Executar T14 em ambiente autorizado.
- A API de revisões consulta CVM com autorização do quadro e nega cartões do cofre. G13 fornece adaptador experimental fora do host, ainda sem integração operacional com Workspace. As ligações de EVR, commit, tag, repositório, HCE e PCE dependem da montagem e das integrações previstas em G16/G18. Não declarar integrações operacionais.
- Pesquisa considera o resumo dos primeiros 500 caracteres de valores longos. O comparador limita a árvore a 20.000 nós e 100 níveis. O modo bruto e dados já retornados pelo host devem permanecer sujeitos à autorização do backend.
- P06/R10 segue parcial. A matriz transversal indicada pelo impact aguarda validação do marco.

O roteiro de verificação acompanha o checkpoint. O teste visual interativo e as integrações listadas permanecem pendentes. O estado de T14 é bloqueado até prova funcional no ambiente autorizado.

[Checkpoint](G14_CHECKPOINT.json) · [Evidências](G14_EVIDENCE.json) · [Roteiro](G14_COMO_TESTAR.md).
