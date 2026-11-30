# Desenvolvimento do produto Gastro Oceânica

O quadro de execução e os cartões de requisitos técnicos do Gastro pertencem ao ambiente **Workspace**. Eles acompanham a construção do produto; não fazem parte dos dados nem da navegação operacional da aplicação Gastro.

O Gastro é o produto resultante: deve expor os fluxos de clínica/gestão implementados para seus perfis, usando shell, permissões, componentes e contratos Orbit. Sua documentação de domínio e as evidências de origem permanecem em `products/gastro-oceanica/app/docs/features/` e no mapeamento iClinic. Cartões de implementação e decisões técnicas ficam no Workspace.

## Fronteira dos dados

- Workspace mantém o quadro de desenvolvimento e seus cartões.
- Gastro mantém seu banco, grupos clínicos, fixtures sintéticas e dados operacionais isolados.
- Não copiar pessoas atendidas, atendimentos, documentos ou outros dados clínicos para o quadro de desenvolvimento.
- Só registrar no quadro requisitos rastreáveis às fontes do produto; incertezas clínicas e legais devem permanecer explicitamente bloqueadas, sem virar regras inventadas.

## Demanda de prontuários como cards

No produto Gastro, prontuários são listados como cards. Criar, consultar/editar e executar ações de domínio deve abrir em modais, reaproveitando as capacidades comuns de listas, formulários e cartões do Orbit. O CRUD clínico e os schemas permanecem no plugin `gastro-clinic`; a colaboração genérica vinculada ao prontuário usa `record-cards`. O cartão é uma projeção vinculada ao registro versionado e não replica conteúdo clínico em descrição, checklist, comentários ou anexos. Toda ação de escrita revalida no backend o ator, o registro original, a unidade/grupo e as permissões efetivas. Cada perfil mantém seus próprios prontuários e regras de negócio; a simulação ROOT permanece somente leitura. Dados de saúde de desenvolvimento são sintéticos. Validar contratos e compatibilidade no Forge antes de projetar mudanças comuns para os runtimes.

## Estado da transferência

A localização canônica do quadro é Workspace. A transferência foi concluída para o quadro **Gastro Oceânica · Requisitos de desenvolvimento** (`6f858652-d753-4819-88a6-f3165dc6e8ad`), dentro do grupo padrão do ROOT no ambiente Workspace.

- 4 listas e 17 cartões transferidos, preservando a ordem e os estados.
- Os 17 snapshots de revisão foram gerados pelos triggers do Core no banco de destino; nenhum número de revisão foi escrito manualmente.
- Um cartão de prontuário foi atualizado para refletir o mapeamento iClinic: escopo observado em separado das lacunas de evolução, prescrição, acompanhamentos e exportação.
- O quadro de origem foi removido do banco Gastro após a validação da cópia. Uma visita pessoal ao quadro não foi transferida.
- Nenhum cadastro, atendimento ou dado clínico foi copiado.

O documento antigo do Gastro citava 17 cartões sem registrar seu conteúdo; a transferência foi feita a partir dos registros persistidos, sem reconstruir cartões por suposição.

## Catálogo iClinic no quadro

O catálogo `91_REGRAS_NEGOCIO/catalogo.md` foi importado integralmente como cartões rastreáveis por ID: **206 regras observadas** e **45 itens inferidos/lacunas**, em listas separadas por domínio. Cada cartão contém o texto completo da entrada do catálogo, condição, resultado/limite, critério, escopo e evidências quando presentes. As entradas inferidas são explicitamente identificadas e não são apresentadas como regras confirmadas.

O quadro contém agora 24 listas e 268 cartões: 251 entradas do catálogo e os 17 cartões de visão geral preexistentes. Os cartões-fonte do catálogo ficam incompletos por padrão; a classificação de evidência não foi convertida em estado de implementação.

## Áreas de impacto e atualização do catálogo

No Workspace, **Ver por componente** é uma visão de organização do quadro Gastro; as listas originais continuam representando o fluxo de trabalho e não são renomeadas nem reordenadas para misturar status com domínio. Um cartão pode aparecer em mais de um componente. Cartões sem classificação aparecem em **A classificar**.

O catálogo de componentes é: prontuário, agenda e consultas, pacientes e cadastros, unidades e grupos, profissionais e equipe, perfis e permissões, modelos e documentos, comunicação, gestão financeira, estoque e relatórios. São agrupamentos de trabalho derivados das áreas documentadas em `products/gastro-oceanica/app/docs/features/`; eles não afirmam que um comportamento observado no iClinic já esteja implementado no Orbit.

Cada cartão pode registrar componentes e alvos técnicos afetados (Orbit Core e/ou plugins), com uma revisão de impacto append-only, as versões capturadas do Core e dos plugins reconhecidos pelo catálogo compatibilizado do Forge, origem da classificação e justificativa. Isso é separado de `card_revision`, que continua versionando título/descrição, e de `card_plugin_layouts.plugin_ids`, que significa plugins ativos/configurados no cartão. Classificação manual tem precedência; a IA classifica ou atualiza apenas registros de origem IA, e cada ID é validado no backend. O modelo recebe esse pedido dentro da execução existente, sem chamada adicional.

Forge é a referência de versões e compatibilidade de plugins. A visão de componentes no Workspace não instala, modifica nem publica plugins; ela registra o impacto para facilitar que as mudanças sejam versionadas e reconciliadas no Forge.

**Atualidade da fonte:** o mapeamento local indica `catalogo.md` e `regras.json` atualizados em 18/11/2026. No snapshot desta implementação, os SHA-256 observados foram `fd5f9b4bff3fe731d4bba25835ef53689bea63cf8370b239efb59432b82b2196` e `2e3666f83df0b5a85e64c997685b93ef94625920a84d1bab4b252f7ccec3ebb1`, respectivamente. A importação anterior registra 206 regras observadas e 45 inferidas/lacunas, mas ainda não existe sincronizador que compare a fonte com os 251 cartões. Até essa comparação ser executada no banco Workspace, não afirmar que a cópia viva está atualizada só com base neste README; preserve os IDs, evidências e limites da fonte.
