# G18 · ACM, conectores e perfis de capacidades

O candidato passa pelo cofre somente após autorizar a combinação de conta, produto, Grupo, projeto, ator, finalidade, classe de dados e faturamento. A revogação e a rotação avançam a versão no armazenamento privado. Perfis registram a origem da observação, a validade e a saúde por modelo. CLI autenticado não comprova disponibilidade de um modelo na conta.

O T28 passou em laboratório. O teste confirmou as recusas antes do cofre ou transporte, a abertura de circuito por HTTP 429, timeout, cancelamento, revogação, rotação e redação no status do CONTROL. Quatro casos do ACM e nove regressões do CONTROL passaram em série. O T22 permanece bloqueado na prova com conexão real.

## Pendências

- T22 precisa de conexão isolada expressamente autorizada para verificar autenticação, acesso, integração e cancelamento com provedor real. Nenhuma conta ativa ou segredo foi lido nesta etapa.
- O candidato usa os contratos do ACM e a saída observacional existente da BIOS. A montagem do executor CLI de produção, a administração visual de conexões e a ativação no CONTROL PROD continuam pendentes.
- Codex App Server permanece sob o contrato existente. O módulo novo usa Codex CLI e Claude Code por port verificado. A existência de documentação oficial não atesta modelos ou modalidades disponíveis em uma conta.
- P06/R10 permanece parcial. O erro assistido de P03 não foi convertido em prova operacional.

[Checkpoint](G18_CHECKPOINT.json) · [Roteiro](G18_COMO_TESTAR.md) · [Evidências](G18_EVIDENCE.json).


## Preparação da prova autenticada

O comando `node tools/orbit/acm-verify.mjs --grant /caminho/privado/t22-grant.json` consulta somente os metadados do modelo em uma conta de teste com autorização prévia. A checagem de escopo, a recusa de configuração vencida e a redação do recibo passaram com transporte simulado. T22 permanece bloqueado enquanto a conexão isolada e a autorização estiverem pendentes.


## G18 · Sessão Codex verificada pelo cliente oficial

O comando `node tools/orbit/acm-codex-status.mjs` confirmou o login do operador via ChatGPT com CLI 0.180.0 e consultou o catálogo pelo App Server. Foram observadas nove entradas. Seis casos de laboratório passaram. O acesso por modelo é desconhecido. Cancelamento em provedor e montagem do CONTROL continuam pendentes. A etapa permanece parcial.


## G18 · Administração de conexões do CONTROL

O operador pode cadastrar uma conexão previamente autorizada, conectá-la, verificar a saúde, revogar e reconectar pelo painel. A assinatura vincula o comando à geração e ao perfil. O ensaio HTTP rejeitou observador, alteração do destino, repetição e geração vencida. O acesso privado do ensaio foi removido ao sair. O roteiro está em [G18](G18_COMO_TESTAR.md).

A suíte passou nos oito casos do ACM. Os ensaios iniciais de recuperação e reinício dos filhos descartáveis excederam o prazo. A fixture de timeout usa três segundos diante do atraso injetado de seis segundos. O reinício usa o prazo padrão do supervisor. Os nove testes passaram com afinidade de dois núcleos. O fluxo de administração foi verificado por HTTP em loopback com respostas sintéticas. A autorização de uso real segue limitada à consulta já registrada. A ativação de produção depende de homologação.

### Dispensa do operador

Operador dispensou testes em provedores reais e provas que exigem sua intervenção até segunda ordem. Inferência e cancelamento remoto dispensados. Ativação PROD sujeita à homologação. O T22 cobre o escopo aplicável com autenticação local já comprovada, telemetria sanitizada e interação HTTP no candidato. A prova remota está registrada como not_run. Os arquivos do fechamento anterior estão preservados no commit 452c2ed1823b9ae12cba0d1953c1a3ee16c68242. A fila contínua local usa Sol High e admite retorno ao modo manual por dispatch.py mode manual.
