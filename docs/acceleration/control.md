# CONTROL em DEV

A fonte do supervisor fica em `orbit-control`, na árvore local `../orbit-g02-g03/trees/control-dev`. O registro em `tools/orbit/control/candidate.json` identifica a origem, a etapa e o SHA-256 de cada arquivo. A CLI confere o pacote `orbit-control.patch` e aplica a cópia em diretório privado temporário. Os estados de prévia e a versão estável têm referências distintas. A existência de uma cópia local concede zero permissões sobre serviços reais.

## Checagem no terminal

Use Linux, Node 22.22, Git e as dependências de desenvolvimento instaladas no Workspace. Na raiz do monorepo, execute um comando por vez.

```sh
node tools/orbit/control-candidate.mjs test
node --test --test-concurrency=1 tools/orbit/control-integration.test.mjs
```

O primeiro comando interrompe dois filhos HTTP descartáveis, consulta a BIOS, recupera os alvos, verifica a compensação após falha e ensaia a restauração do supervisor por um bootstrap separado. Valida também as duas prévias, a dupla aprovação e a recusa de operações indevidas.

O segundo aciona a confirmação da tela Ambientes com uma sessão de ensaio. A tela envia uma chamada ao controlador do Workspace. A Control API executa o reinício do Forge descartável. Compare os PIDs, o identificador da operação e o histórico na BIOS. A perda da conexão deve resultar em HTTP 503 e zero mutações nativas.

## Teste visual pelo operador

1. Execute `node tools/orbit/control-candidate.mjs laboratory`. Abra o endereço local de `endpoint` e entre como `operator` com o valor correspondente no arquivo privado `access`. Mantenha o terminal aberto. Use somente cartões do laboratório.
2. Em Forge e Workspace, use **Iniciar** e depois **Parar**. Confirme a ação quando solicitado. Recarregue a BIOS diretamente com os dois alvos fora do ar. Verifique a matriz, a condição dos processos e o histórico. Acione **Recuperar** para cada alvo e confira o retorno da saúde. O laboratório representa cada aplicação por um filho HTTP local.
3. Em uma sessão separada, use `observer` para conferir a restrição de escrita. Encerre o laboratório com Ctrl+C. Para as prévias, execute separadamente `node tools/orbit/control-candidate.mjs dev` e `node tools/orbit/control-candidate.mjs homolog`. Abra cada endpoint com o respectivo acesso temporário, confira a identificação do candidato e a matriz sintética. Encerre cada prévia com Ctrl+C.
4. Para verificar a tela do Workspace, inicie um novo laboratório. Use somente uma instância de testes isolada do Workspace com o mesmo usuário local, `ORBIT_ENV=test`, `ORBIT_CONTROL_MODE=laboratory` e `ORBIT_CONTROL_CONNECTION` apontando para o caminho absoluto privado de `link`. Restrinja o arquivo ao proprietário. Mantenha as credenciais fora de logs, URLs e Git.
5. Inicie o Forge descartável pela BIOS. Na instância de ensaio, com permissão de gestão, abra **Ambientes** em `/environments`. Verifique a indicação de ensaio, use **Reiniciar** em Forge e confirme uma vez. Compare o recibo no **Histórico do supervisor** com a BIOS em **Abrir BIOS**. Encerre o laboratório e atualize a página. Confira o aviso de indisponibilidade e o bloqueio das ações. Encerre o Workspace de ensaio.

## Autoridade e recuperação

O host vigente usa a gestão anterior até a transferência explícita. Assim que o processo do Workspace seleciona CONTROL, todas as ações de processo dependem dessa conexão, inclusive após perda do arquivo ou da API. A BIOS atende diretamente em loopback e usa acesso próprio. Cada operação exige alvo registrado, escopo, geração conferida, identificação e trava. Uma repetição válida recupera o recibo. Falhas de saúde acionam a compensação conforme a imagem conhecida.

O host estável exige unidade protegida, política, armazenamento privado e aprovações independentes. O bootstrap externo verifica a imagem e a sequência de atualização, troca o ponteiro e restaura a versão saudável se a substituição falhar. A instalação no host e a adoção operacional dependem da aprovação de release. A supervisão de processo do ACM admite apenas metadados recentes autorizados. A integração de provedores e quotas pertence a G18.

## G12 · Conciliação global e validação incremental

O modo estável exige um comprovante global assinado pelos dois aprovadores e um inventário independente mantido pelo host. O bootstrap verifica a imagem selecionada. Para o processo de aplicação, o adaptador nativo vincula o grant ao alvo, tentativa, revisão, predecessor e artefato homologado. A API nativa do Workspace aceita a verificação local e recusa publicação direta. Ver [G12](global-reconciliation.md) e o README do candidato. A instalação no host real depende da transferência formal de autoridade.
