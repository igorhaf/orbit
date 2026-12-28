# Entrega de uma revisão

## Preparação

Compare o commit de origem com a composição aprovada e confirme o ambiente de destino. Valide os contratos no Forge e depois no Core. Confira a restauração do backup, os testes do produto e as autorizações do Control antes de promover para homologação ou produção.

## Promover no Control

**Controle local** indica que o proprietário habilitou a operação na própria máquina. A versão estável pode continuar em uso sem certificado. O Control confere a revisão Git e a resposta dos serviços. A aprovação de cada mudança continua separada. O observador tem acesso somente para leitura.

Para levar as mudanças de DEV a HOM, entre como operador e use **Preparar homologação**. Quando a Orbita tem mudanças, o Control reúne primeiro Core, Forge e Workspace. Rumo e Gastro Oceânica mantêm suas versões até sua própria promoção. Se houver alterações sem commit no supervisor ou nos produtos, o painel indica onde revisar antes de prosseguir.

O pedido fica salvo no computador. O Forge identifica os arquivos e a revisão de cada componente no Git. Quando chegam as conciliações, as observações dos serviços e as decisões para a mesma versão, ele monta a proposta automaticamente. **Verificar aprovação** consulta a entrega do Forge e a fila local. Quando a composição passa na verificação, o painel indica a compatibilidade. A ação de promover aparece quando o Control valida a proposta completa. A preparação mantém as branches intactas.

Em **Promoções**, confira a linha do produto e a coluna de destino. **DEV → HOM** leva a revisão de desenvolvimento para homologação. **HOM → PROD** leva a revisão homologada para produção. **Em dia** significa que os dois commits locais são iguais. Expanda **Aguarda Orbita** para identificar as dependências. Em **Referências Git e bancos**, confira branches, commits e a preparação dos bancos.

No modo **Somente leitura**, o painel permite apenas consultar. Para promover, acesse o Control em modo de operação com perfil de operador. **Aguarda proposta** indica que nenhuma proposta válida está disponível para aquela passagem. As duas assinaturas, a compatibilidade e as provas da etapa continuam obrigatórias.

Quando houver uma única proposta coordenada para HOM, a revisão já aparece aberta. Para as demais propostas, use **Revisar** ou **Revisar conjunto**. Confira os produtos, o destino e os commits. **Promover para homologação** confirma a operação em um clique. Para produção, marque também a caixa de confirmação antes de usar **Promover para produção**. O prazo exibido usa o horário do Recife e vale por até um minuto. Se vencer, atualize o painel e revise novamente. Em caso de interrupção, confira as referências e os recibos antes de repetir qualquer ação.

A promoção atualiza o Git local. Para verificar a versão que está atendendo os usuários, consulte o recibo de implantação.

## Reversão (rollback)

Se uma verificação falhar, mantenha a versão estável e registre a falha. Preserve os dados e o histórico de migrações. Antes de recuperar uma versão anterior, teste a compatibilidade com o schema atual em ambiente isolado e obtenha autorização para a manutenção.

### Sincronizar quadros de teste

No Workspace DEV local, quem pode consultar ambientes encontra **Control** na barra superior ou no menu compacto. O link abre o painel da máquina em uma nova aba. Use o acesso de operador do Control. Em **Sincronizar dados de produção**, escolha o produto e DEV ou HOM e clique em **Ver prévia**. O banco de destino deve estar ativo e compatível. Se houver quadros ausentes no Workspace, prepare-os e confira a nova prévia antes de aplicar.

A operação lê produção e atualiza somente a amostra de quadros, listas e cartões com textos mascarados. Alterações locais em conflito suspendem a aplicação. A sincronização preserva os acessos de cada ambiente. Para entrar no Workspace DEV, use o e-mail e a senha locais de `acesso-dev.env` no diretório privado do ambiente.
