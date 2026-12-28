# Isolamento dos ambientes

## Verificação de migrações

Compare o histórico de migrações do banco alvo com o código do estágio. Em caso de divergência, identifique a revisão aplicada e preserve a trilha de auditoria.

## Isolamento

Confira a identidade do banco, a função de acesso, as portas e os diretórios privados do estágio. Teste a restauração em banco descartável antes de autorizar uma mudança operacional.

## Dados de teste vindos da produção

Na BIOS, abra **Dados de teste** para localizar o comando de prévia do produto. A BIOS permanece em consulta. O operador executa a carga pelo Control local, na raiz do supervisor, com Node 24 e o banco de destino ativo.

```sh
node control/refresh-stage.mjs --plan workspace-dev
```

Substitua o destino por `workspace-hom`, `forge-dev`, `forge-hom`, `rumo-dev`, `rumo-hom`, `gastro-oceanica-dev` ou `gastro-oceanica-hom`. O Core não tem banco. Cada execução lê apenas a origem estável do mesmo produto em uma transação de leitura. O nome histórico `dev` do runtime estável do Forge continua válido.

Confira `slot`, `counts` e `action` antes de usar o comando em `next`. O valor `pin` identifica a prévia. O Control recalcula o plano em cada comando e recusa uma confirmação antiga se os dados selecionados ou as revisões mudaram.

- **prepare** cria os quadros de teste ausentes no primeiro Grupo da conta ROOT local pela API autenticada do Workspace. A API precisa estar ativa na unidade do estágio e usar o banco desse estágio. O Control usa o arquivo privado `acesso-dev.env` ou `acesso-hom.env` desse perfil. O catálogo local gerado permite apenas monitoramento. Cada quadro criado permanece se uma chamada posterior falhar. Repita a prévia para conferir o que falta.
- **apply** importa as alterações em uma transação do destino. Em produtos sem o cadastro do Workspace, o Control também cria os quadros locais nessa transação. Uma falha antes da confirmação desfaz as escritas da transação. Execute a prévia novamente após a carga.
- **current** indica que os campos selecionados já coincidem ou que não há registros elegíveis. **review** indica conflito com edições locais. Preserve as alterações e confira os dados do destino. O Control também interrompe a operação se detectar troca ou renomeação de quadro já vinculado.

A amostra reproduz a distribuição dos quadros comuns abertos, listas, sublistas e cartões, com posições, conclusão e estado de arquivamento. O destino gera códigos nativos. Os títulos são sintéticos. Ficam de fora textos livres, quadros internos, contas, segredos, mídias, prontuários, dados financeiros, integrações, permissões e filas. Os dados de domínio específicos de cada produto não são replicados. Há limite de 10 mil linhas por tipo. Uma origem maior interrompe a operação sem truncar os dados.

O Control preserva registros locais que desapareceram da seleção de origem e conta esses itens em `retained`. O schema local `orbit_stage_sync` guarda vínculos, resumos de comparação e contagens das aplicações concluídas. A carga não altera branches, não promove versões e não agenda replicação contínua. Mantenha o backup do destino antes de uma atualização. O registro de contagens não restaura dados.

## Inicialização estável de Rumo e Gastro Oceânica

O lançador do supervisor valida a origem de cada processo antes de abrir a API ou a web. Enquanto o catálogo aponta para o monorepo, o produto deve pertencer à raiz em `main`. Após a montagem separada, o lançador exige a worktree de produção em `products/<produto>`, vinculada a `../orbit-repositories/<produto>.git` na branch de produção do manifesto. A execução ocorre em `app/apps/api` ou `app/apps/web`. DEV e HOM continuam com unidades próprias.

O arquivo privado de cada produto fica em `products/<produto>/.env`, com permissão 0600 e ignorado pelo Git. Preserve esse arquivo no backup local antes da troca de diretórios e restaure-o no produto correspondente. A API usa esse caminho para a configuração e o Cofre. A web recebe apenas a configuração pública selecionada pelo lançador. Arquivos de ambiente adicionais na pasta da web impedem a partida.

### Conferência antes da manutenção

Na raiz do supervisor, execute com o Node 24 da instalação local, substituindo `rumo` por `gastro-oceanica` para conferir o outro produto.

```sh
node tools/orbit/run-native.mjs rumo api --check
node tools/orbit/run-native.mjs rumo web --check
node tools/orbit/run-native.mjs rumo api --preview-unit
node tools/orbit/run-native.mjs rumo web --preview-unit
```

A prévia imprime o complemento da unidade de usuário `native-<produto>-<canal>.service`. Confira a raiz, o executável do Node, o produto e o canal. As linhas vazias de EnvironmentFile e Environment removem a configuração compartilhada pela unidade anterior. O comando não instala o complemento. Valide em diretório separado com `systemd-analyze --user verify`. A instalação e a troca do processo exigem manutenção autorizada. Guarde os complementos anteriores para retorno e confira as oito portas do conjunto estável após a troca.
