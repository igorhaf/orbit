# B00 — Preparação e validação do pacote V4

**Estado:** validado para a etapa de preparação do pacote. Isso não valida o produto nem autoriza P01 automaticamente.
**Configuração autorizada:** GPT-6 Luna (`gpt-6-luna`) / High / Standard.
**Revisão:** `2026-12-23-v4`. **Contrato B00 SHA-256:** `476d05d04445a9a7bc5217433c905b0247e2db8ff48d9f02dcd9e292582471b6`.

## Baseline e preservação

- Repositório observado em `main`, HEAD `24b08076219908f3bdfa3a705bb838aa6cc5b319`; antes das gravações B00 havia 88 caminhos reportados como modificados no working tree. Não houve checkout, reset, commit, push, alteração de produto nem sobrescrita desses caminhos.
- O pacote V4 está na raiz observada do repositório (`roadmap/PACKAGE_FILES.json` e `scripts/bootstrap.py` resolvem a raiz). `bootstrap.py check` encontrou 115 arquivos íntegros, incluindo as 16 skills visíveis. Nenhuma restauração foi necessária.
- A busca por diretórios de checkpoints V1, V2 e V3 em `Data Doc/` não encontrou resultados. Nenhum status antigo foi copiado ou inferido como válido; não foi localizado ZIP V4 nos diretórios de projeto examinados. As evidências GOAL 001 existentes permanecem intactas.
- A primeira consulta V3 usava caminhos `.agents/skills/` inexistentes. A estrutura V4 corrigida usa `skills/`; a verificação atual passou sem instalar ou copiar skills nativas.
- A consulta inicial de status encontrou crescimento exponencial ao percorrer dependências de revisão compartilhadas em `blocked_ancestor`. A travessia foi alterada para DFS iterativo com conjunto `seen`, e uma fixture agora verifica que `roadmap.py status` termina e identifica P01. O índice foi atualizado apenas para os hashes de `scripts/roadmap.py` e `scripts/test_roadmap.py`.

## Verificações observadas

| Critério | Verificação | Resultado observado |
|---|---|---|
| B01 | `python3 scripts/bootstrap.py check` | Exit 0; 115 arquivos íntegros. A suíte de dispatch também passou pelo fixture de restauração: criou arquivo ausente e preservou arquivo divergente. |
| B02 | `python3 scripts/roadmap.py validate` | Exit 0; 52 etapas, 111 critérios, dependências acíclicas, skills, perfis e paradas. |
| B02 | `python3 scripts/test_roadmap.py` | Após a correção, 11 testes passaram; 1,17 s observados. Inclui a fixture de término do status. |
| B03 | `python3 scripts/test_dispatch.py` | Após atualizar o índice, 9 testes passaram; 1,74 s observados. Inclui pausa, retomada, divergência, finish, checkpoint e proteção de arquivo divergente em fixtures temporárias. |
| B03 | Despacho real B00 | Ticket `4c0e56c4240193d77dc0ff5e8046021430aad2e7aac1072bb52c07ebf1a8a74f`; autorização do operador registrada. Não se alegou detecção automática do modelo. |

As suítes acima são testes determinísticos do pacote/orquestrador, não provas funcionais de produto. Os fixtures de restauração operaram em diretório temporário e não alteraram o pacote. Não houve teste visual ou ação externa.

## Reuso e pendências

Não há checkpoints V1–V3 disponíveis nos diretórios consultados para formar um ledger de reuso por Goal. Nenhuma evidência histórica foi promovida. P01 só pode iniciar após este checkpoint e o novo despacho de `finish`; seu conteúdo permanece inalterado.

**Fingerprint dos inputs de B00:** `beb9deb4d23ccf7b49017ee078c2578e2eedbb8f2ea5da676157eac283310bba`. Foi calculado sobre os hashes de AGENTS.md, controlador, INICIAR.md, regras, contrato B00, manifesto, índice do pacote, schema, bootstrap/roadmap/dispatch e as duas suítes offline. Não há bloqueios B00 conhecidos.

## Arquivos B00

- Criados: `B00_RELATORIO.md`, `B00_CHECKPOINT.json`, `B00_COMO_TESTAR.md` e `DESPACHO_ATUAL.json`.
- Corrigidos dentro do escopo de preparo: `scripts/roadmap.py` (travessia iterativa), `scripts/test_roadmap.py` (regressão do status) e hashes correspondentes em `roadmap/PACKAGE_FILES.json`.
- Atualizado: `Data Doc/PROGRESS.md`, com este marco de preparação.
- Sem alterações nos arquivos de produto ou nas evidências anteriores.

## Continuidade

Depois de `dispatch.py finish`, o próximo elegível esperado é P01: **GPT-6 Luna (`gpt-6-luna`) / High / Standard**, arquivo `goals/GOAL_001_P01_retomada.md`. A confirmação manual de configuração deve acompanhar a retomada; B00 não inicia P01.
