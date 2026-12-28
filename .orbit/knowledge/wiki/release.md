# Entrega de uma revisão

## Preparação

Compare o commit de origem com a composição aprovada e confirme o ambiente de destino. Valide os contratos no Forge e depois no Core. Confira a restauração do backup, os testes do produto e as autorizações do Control antes de promover para homologação ou produção.

## Promover no Control

**Controle local** indica que o proprietário habilitou a operação na própria máquina. A versão estável pode continuar em uso sem certificado. O Control confere a revisão Git e a resposta dos serviços. A aprovação de cada mudança continua separada. O observador tem acesso somente para leitura.

Para levar as mudanças de DEV a HOM, entre como operador. Use **Preparar pedido** uma vez para reunir os produtos alterados na ordem de promoção. **Baixar pedido** entrega o arquivo pronto para os responsáveis pela aprovação. O Control guarda uma cópia privada. Se a versão mudar, atualize o painel e prepare outro pedido.

Após o emissor publicar a proposta assinada, use **Atualizar painel** e confira as revisões em **Revisar conjunto**. Se o Control informar que a resposta venceu, solicite uma nova resposta para o plano atual. Preparar ou baixar um pedido mantém as branches intactas.

Em **Promoções**, confira a linha do produto e a coluna de destino. **DEV → HOM** leva a revisão de desenvolvimento para homologação. **HOM → PROD** leva a revisão homologada para produção. **Em dia** significa que os dois commits locais são iguais. Expanda **Aguarda Orbita** para identificar as dependências. Em **Referências Git e bancos**, confira branches, commits e a preparação dos bancos.

No modo **Somente leitura**, o painel permite apenas consultar. Para promover, acesse o Control em modo de operação com perfil de operador. **Aguarda proposta** indica que nenhuma proposta válida está disponível para aquela passagem. As duas assinaturas, a compatibilidade e as provas da etapa continuam obrigatórias.

Use **Revisar** para um produto ou **Revisar conjunto** para uma promoção coordenada. Confira o destino e os commits, marque a confirmação e selecione **Promover**. O prazo exibido usa o horário do Recife e vale por até um minuto. Se vencer, atualize o painel e revise novamente. Em caso de interrupção, confira as referências e os recibos antes de repetir qualquer ação.

A promoção atualiza o Git local. Para verificar a versão que está atendendo os usuários, consulte o recibo de implantação.

## Reversão (rollback)

Se uma verificação falhar, mantenha a versão estável e registre a falha. Preserve os dados e o histórico de migrações. Antes de recuperar uma versão anterior, teste a compatibilidade com o schema atual em ambiente isolado e obtenha autorização para a manutenção.
