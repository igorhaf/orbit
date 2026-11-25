# Inventário administrativo

O plugin filho `gastro-inventory` mantém catálogo de produtos, lotes, entradas, saídas e histórico append-only por workspace. Produtos têm um estoque mínimo inteiro opcional (padrão zero); o filtro **Estoque baixo** considera produtos com mínimo maior que zero e saldo atual menor ou igual ao mínimo. Movimentos validam produto/lote no mesmo escopo, usam chave idempotente e transação, e impedem saída acima do saldo disponível.

O estoque é administrativo. Não calcula dose, prescrição, consumo clínico ou exigência sanitária. O mínimo é um limite local de reposição, não uma recomendação clínica ou sanitária. A migration 308 é aditiva e ainda não foi aplicada a banco operacional. Use dados sintéticos até a instituição aprovar seus próprios parâmetros e executar as migrations no banco isolado do produto.
