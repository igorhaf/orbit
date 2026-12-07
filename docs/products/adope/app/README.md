# Orbita Adope

Aplicação de publicação de sites com Next.js, NestJS e PostgreSQL. O Adope usa Workspace como base técnica gerada, mas sua experiência e perfil de produto são CMS-first: a home é editorial e os quadros/Grupos de gestão estão desativados no perfil.

## Recursos CMS

- Gerenciamento de páginas e artigos com busca e filtros por tipo e status.
- Rascunho, publicação imediata, agendamento, arquivamento e links permanentes.
- Revisões anteriores preservadas ao salvar conteúdo.
- Biblioteca de mídia com texto alternativo e seleção de imagem destacada.
- Categorias, tags, menus e templates de página e artigo.
- Renderização pública de conteúdo publicado em `/site/<slug>`.

O plugin base `cms-toolkit` é agnóstico e inerte sem subplugins. `cms-content`, `cms-media`, `cms-taxonomy`, `cms-navigation` e `cms-templates` fornecem os módulos genéricos; `adope-site` compõe a experiência específica do produto. Consulte a [documentação do CMS](../docs/site-cms.md) e o [guia de instalação do Adope](../README.md).

## Execução local

O produto tem portas Web/API 3014/4014 e banco isolado `orbit_adope`. Para provisionar e iniciar, siga os passos em [README do Adope](../README.md). O gerador não inicia serviços automaticamente. Não copie bancos, dados ou credenciais de outros produtos.

## Simulação ROOT

A simulação de perfis conserva o ator ROOT de auditoria e os fixtures próprios do produto. Use o seletor ROOT na home para trocar o perfil; a leitura continua isolada e somente leitura até existir uma implementação autorizada de escrita simulada. Consulte [perfil e simulação](../docs/profile-simulation.md).
