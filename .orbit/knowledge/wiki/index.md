# Conhecimento da Orbita

As páginas de produto ficam na branch DEV do respectivo repositório. Os links abaixo usam as montagens locais do supervisor. Em um clone separado do produto, abra `.orbit/knowledge/wiki/index.md`.

| Produto | Wiki | JSON de engenharia |
| --- | --- | --- |
| Workspace | [Abrir](../../../products/dev/workspace/.orbit/knowledge/wiki/index.md) | [Schema](../../../products/dev/workspace/.orbit/cards/schema.json) |
| Forge | [Abrir](../../../products/dev/forge/.orbit/knowledge/wiki/index.md) | [Schema](../../../products/dev/forge/.orbit/cards/schema.json) |
| Core | [Abrir](../../../products/dev/core/.orbit/knowledge/wiki/index.md) | [Schema](../../../products/dev/core/.orbit/cards/schema.json) |
| Gastro Oceânica | [Abrir](../../../products/dev/gastro-oceanica/.orbit/knowledge/wiki/index.md) | [Schema](../../../products/dev/gastro-oceanica/.orbit/cards/schema.json) |
| Rumo | [Abrir](../../../products/dev/rumo/.orbit/knowledge/wiki/index.md) | [Schema](../../../products/dev/rumo/.orbit/cards/schema.json) |

## Integração dos produtos

Consulte [Responsabilidades por produto](responsabilidades.md) para entender as diferenças de código e [Entrega de uma revisão](release.md) para conferir o fluxo de promoção.

## Consultar uma wiki

Para pesquisar a página inicial de uma versão DEV verificada, execute `node control/product-knowledge.mjs --wiki workspace "repositórios"` na raiz. Substitua `workspace` por `forge`, `core`, `gastro-oceanica` ou `rumo` conforme o projeto. O resultado mostra a branch, o commit e as seções encontradas. A consulta é local e independente da pesquisa geral do OKE.

## Atualizar as referências dos cartões

No supervisor, execute `node control/product-knowledge.mjs --plan` para conferir as contagens no Workspace de desenvolvimento. Use `--write` para atualizar e `--verify` para comparar os cinco índices e os hashes com a consulta atual. O arquivo `.orbit/cards/local/current.json` aponta para os JSON imutáveis no mesmo diretório pelo SHA-256. O código permanente, o produto, o ambiente e as revisões permitem identificar a demanda no Workspace. O conteúdo e as permissões permanecem no Workspace. Mudanças no banco exigem nova atualização.

## Reaproveitar uma informação

Use os arquivos de `../backups-orbit/documentos/` apenas como referência para uma revisão. Identifique o produto e a versão, confira o fato contra o código e as regras vigentes, remova dados privados e aprove a síntese na wiki do produto. A seleção e a conferência de hashes são determinísticas. Uma sugestão editorial ou de IA é um rascunho até revisão. Evite importar lotes ou criar novas cópias informativas em Data Doc.

O OKE do supervisor separa recibos vigentes por escopo em `records/`. A consulta histórica explícita exige o histórico Git da revisão indicada em `control/knowledge-history.json`. O backup externo não participa da busca. Use `node control/verify-knowledge-archive.mjs` para conferir a integridade da cópia externa. Confira também [entrega e reversão](release.md) e [isolamento](isolation.md).
