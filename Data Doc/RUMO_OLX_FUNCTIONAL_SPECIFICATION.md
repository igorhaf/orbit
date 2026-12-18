# Rumo — anúncios: estado funcional

Implementado parcialmente no código: cadastro e edição de produtos do proprietário e rascunhos de anúncios; navegação depende da permissão do plugin. Publicação, sincronização, imagens, chat, IA e confirmação externa não estão implementados. O estado exibido para a OLX não é presumido publicado. Migração ainda não aplicada.


## Estado consolidado após a retomada

Implementado parcialmente no código: CRUD de produtos e rascunhos no escopo do proprietário; upload/remoção de imagens; categoria livre e seleção persistida de imagens por anúncio; sugestões textuais revisáveis via IA; leitura local de conversas/rascunhos e operações; sessão visual com login/2FA manual, gravação cifrada e checagem periódica. A sessão só passa a válida após HTTP 200 na rota /anuncios; redirect para /acesso ou 401 significa expirada.

Publicação, edição externa, importação/sincronização, envio/recebimento de chat, catálogo dinâmico de categorias, conexão do worker/adapter e confirmação externa seguem sem implementação operacional. Migrations 246–251 continuam sem aplicação. As mudanças de sessão, readiness e campos do anúncio feitas nesta retomada não foram testadas.



### Limites de imagens da publicação doméstica

Seleção no anúncio limitada a 6 imagens e validação exige cada imagem até 5 MiB, total até 30 MiB, conforme a orientação pública de publicação geral da OLX (categorias Autos/Imóveis têm exceções de até 20). Upload local do produto permanece com limite de armazenamento próprio de 8 MiB por imagem; arquivos maiores que o limite OLX podem ficar guardados, mas não são publicados. Referência: [Como publicar anúncio](https://ajuda.olx.com.br/s/article/como-publicar-anuncio).



O cadastro de produto inclui CEP opcional da localização do anúncio. A validação exige 8 dígitos; o browser tenta preencher um controle OLX rotulado CEP/código postal e mantém o preenchimento automático do perfil quando não há CEP local. Não enviar o CEP à IA.

## Incremento funcional 2026-12-15

O editor habilita atualizar anúncios vinculados e sincronizar um snapshot público. A sincronização não importa nem modifica dados locais. A área de chat integra autorização OAuth, recebimento de webhook, deduplicação, rascunho, sugestão IA e envio com confirmação; estados ambíguos exigem conciliação. A análise multimodal só usa imagens já armazenadas no produto.

Não afirmar cobertura real antes de confirmar os formulários OLX, os desafios humanos, os metadados públicos e os scopes aceitos pela aplicação integradora. A política oficial descreve que webhook e chat dependem de OAuth e cadastro da aplicação: https://developers.olx.com.br/anuncio/api/oauth.html e https://developers.olx.com.br/chat/receive_message.html.



### Adendo — preço baseado em evidências

Referências públicas são cadastradas pelo titular. O sistema agrupa preço pedido por região e condição, usa janela de 90 dias e só permite copiar a mediana ao valor pretendido quando há pelo menos três itens. A cópia não salva por si mesma e não publica. Ela é uma referência determinística, não preço de venda nem estimativa qualitativa de IA.


### Vincular anúncio existente

No rascunho associado ao produto correto, a pessoa pode inserir URL pública do próprio anúncio e confirmar o vínculo. O sistema não consegue comprovar titularidade apenas pela URL; por isso registra estado pendente e não importa campos nem sinaliza publicado até que uma leitura pública válida seja conciliada. Depois do sync, o snapshot externo é comparado sem alterar o rascunho.
