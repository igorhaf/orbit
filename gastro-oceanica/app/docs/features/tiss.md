# TISS e faturamento regulado

## Estado atual

O produto não implementa emissão, processamento nem transmissão de guias TISS. O financeiro da Gastro é um livro auxiliar administrativo e não representa faturamento clínico ou contabilidade.

A referência local registra uma lista de guias, separação entre Consulta, SP/SADT e Outras Despesas e um formulário inicial de novo lote SP/SADT. Nesse formulário aparecem operadora, contratado/executante, código, tipo e versão; o número do lote e a ação **Adicionar guias** permanecem desabilitados nos estados observados. Nenhum lote foi criado e nenhuma guia foi processada ou transmitida.

## Limites

- Não há contrato comprovado para elegibilidade, agrupamento, validação, duplicidade, concorrência ou persistência das guias.
- A guia sintética citada no inventário de referência ficou sem confirmação de persistência; não se deve reenviá-la nem usá-la como prova de estado.
- O registro local de lote requer confirmação institucional do padrão TISS aplicável, das regras de vínculo entre lote e guia, dos papéis responsáveis e do tratamento de dados identificáveis.
- A aparência de uma ação ou formulário na referência não comprova autorização ou comportamento do servidor.

Até que esses requisitos sejam validados, o produto não apresenta controles que sugiram envio ou processamento TISS. Dados de demonstração não simulam guias reais.

## Evidência consultada

`/home/meada/projetos/iclinic/mapeamento_iclinic/16_TISS/funcionalidades.md`, `regras_negocio.md`, `fluxos.md` e `permissoes.md`. O mapeamento registra estados observados e lacunas; não é uma especificação institucional de faturamento.
