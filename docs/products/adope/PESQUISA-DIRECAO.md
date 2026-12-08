# Pesquisa e direção da proposta

Consulta em 22/10/2026, horário de referência America/Recife.

## Instagram

- Solicitado: https://www.instagram.com/associacaodedoulaspe/
- O HTML público retornou metadados indicando 0 posts. Não se atribuiu o conteúdo desse endereço à associação.
- Os anúncios da ADOPE no Sympla citam https://www.instagram.com/associacaodedoulasdepe/ .
- Esse segundo endereço retornou nome “ADOPE - Doulas de PE”, 1.526 posts nos metadados e um avatar. O avatar foi salvo em `products/adope/app/apps/web/public/images/instagram-avatar.jpg`.
- Na primeira consulta, apenas metadados e avatar foram recuperados. Na revisão visual, o navegador carregou 12 publicações recentes do perfil e permitiu recuperar artes e slides em 1080 × 1350. A leitura integral de todas as publicações NÃO foi realizada.

## Fontes primárias e interpretação

1. https://www.sympla.com.br/evento-online/carteira-doula-socia-da-adope-202202/1604799
   Histórico publicado pela organização: representação, organização de doulas, encontros e participação coletiva. Necessidade inferida: seção institucional e apresentação da missão.
2. https://www.sympla.com.br/evento/carteira-da-doula-adope-2025/2829503
   Campanha encerrada de associação e identificação profissional. Necessidade inferida: explicar o caminho para associação e registrar interesse. Valores, documentação e prazos históricos não foram apresentados como condições atuais.
3. https://www.sympla.com.br/evento/curso-de-formacao-de-doula-adope-2025/2888915
   Formação divulgada em 2025. Necessidade inferida: espaço de formação, referência ao conteúdo e interesse em novas turmas.
4. https://conecta.recife.pe.gov.br/evento/3368
   Divulgação de formação em Recife. Necessidade inferida: agenda com estado explícito e acesso à publicação original.

## Decisões de design

Paleta aproximada observada no avatar: terracota `#a5432c`, laranja `#ce7750`, creme `#fbf7ef`; ocre e verde sálvia como apoios propostos. Não há manual de marca disponível. A marca é usada apenas como avatar original, sem redesenho. As ilustrações vetoriais criadas para a primeira versão foram removidas. As seções agora usam artes originais das publicações da ADOPE, sem recortes, com legendas e links de origem. A tipografia e a diagramação continuam sendo propostas para o site.

## Conteúdo a validar

Lista autorizada de doulas, diretoria atual, estatuto e código de ética, regras e valores atuais de associação, agenda futura, turmas abertas, canais de atendimento e privacidade. Não foram criados depoimentos, números de atendimentos, profissionais fictícias nem vagas de cursos inexistentes.

## Revisão de imagens

Os arquivos selecionados foram incorporados ao produto em `products/adope/app/apps/web/public/images/instagram/`; o seed editorial da reconstrução está versionado na migration `products/adope/app/apps/api/sql/migrations/326_adope_public_site_seed.sql`. O CMS do produto administra os conteúdos publicados pelo banco isolado, sem depender de URLs temporárias do CDN do Instagram.

Publicações selecionadas: `Dej-p5ekc7G` (aprendizado e prática), `DezUXloEXa0` (inscrições encerradas), `DeCGCv1Edwy` (workshop de Libras), `DeJx85OEfrl` (o que é uma doula), `DefVc75D5kh` (carrossel de formação) e `DeACKNXlRGd` (atualização profissional).
