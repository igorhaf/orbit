# Desenvolvimento do produto Gastro Oceânica

O quadro de execução e os cartões de requisitos técnicos do Gastro pertencem ao ambiente **Workspace**. Eles acompanham a construção do produto; não fazem parte dos dados nem da navegação operacional da aplicação Gastro.

O Gastro é o produto resultante: deve expor os fluxos de clínica/gestão implementados para seus perfis, usando shell, permissões, componentes e contratos Orbit. Sua documentação de domínio e as evidências de origem permanecem em `gastro-oceanica/app/docs/features/` e no mapeamento iClinic. Cartões de implementação e decisões técnicas ficam no Workspace.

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
