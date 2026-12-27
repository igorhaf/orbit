# Integrações e Cofre do Rumo

Cada produto Orbita mantém credenciais em seu Cofre privado. O Rumo não lê o Cofre de outro produto e não usa arquivos externos de credenciais.

## Configurar uma credencial

1. Abra o Cofre dentro do runtime do Rumo e crie uma credencial com nome claro.
2. Adicione o campo com a constante correspondente, por exemplo `TRELLO_TOKEN`, e cole o valor diretamente no Cofre.
3. Abra a configuração do plugin Trello no Rumo e selecione a constante do Cofre para cada campo secreto. `TRELLO_KEY` e `TRELLO_TOKEN` são segredos; IDs de quadros e intervalos continuam sendo configurações comuns.
4. Salve. O arquivo `.env` privado do Rumo armazena as referências ao Cofre. O runtime resolve os valores em memória durante a inicialização.
5. Reinicie a API do Rumo para aplicar uma alteração de referência e confira o estado da integração na interface.

Não copie valores secretos para `.env.example`, documentação, cartões, logs ou outro runtime. `.env` é ignorado pelo Git e contém referências `orbit-vault://`, não os valores das credenciais. Segredos de bootstrap, como acesso ao banco e chaves necessárias para abrir o próprio Cofre, continuam em configuração local protegida e não podem depender dele.

## Validar a integração Trello

Na configuração do plugin, confirme que `TRELLO_KEY` e `TRELLO_TOKEN` mostram uma constante selecionada. Depois de reiniciar a API, confira se o plugin informa a integração configurada e tente a ação de leitura/sincronização num quadro de teste autorizado. Se a referência estiver ausente ou inválida, a integração deve falhar sem mostrar o segredo. A execução contra um provedor real depende de credenciais e autorização do operador.
