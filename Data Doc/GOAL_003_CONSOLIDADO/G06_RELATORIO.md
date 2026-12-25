# G06 — Contratos compartilhados, conciliação e segurança base

Candidato `feature/G06` sobre main `55e89dc5`. O despacho de G06 foi retomado pelo operador em GPT-6.2 Sol, Medium, Standard. G01, G02, G03 e G04 passaram pela verificação de dependências. P07/R11 permanece validado em `5ae4b6e1`. A revisão reaproveita o MCP de P02, o transporte de P13 e R11 de P07. R10 de P06 segue parcial. O inventário G03 conserva 84 fatos operacionais desconhecidos. Uma ref local ou uma métrica parcial mantém promoção bloqueada quando faltar recibo exigido.

## Contratos e limites de autoridade

A coluna de origem usa os IDs do [catálogo de arquitetura](../../workspace/app/apps/web/public/architecture-registry.json). Os termos do §22.2 são aliases funcionais. A revisão mantém a identidade e a nomenclatura das implementações.

| Origem e função no G06 | Entrada, autoridade e saída | Consumidor e falha |
| --- | --- | --- |
| PCR, Project Context Registry e registro de projetos | ProjectRegistry resolve ator, raiz, regras, documentos versionados e permissões efetivas. | Context Builder recebe apenas recursos autorizados. Travessia, symlink externo ou Card de outro Grupo interrompem a leitura. |
| CE, Context Engine e Context Builder | Card, faceta, projeto, revisão e executor autorizados geram fontes com proveniência. | CC, Context Compiler, seleciona fontes e fixa hashes e orçamento. CP, Context Compactor, preserva o material obrigatório. Mudança de fonte invalida a entrega. |
| ME, Memory Engine | Histórico verificado até o corte da revisão, vinculado a principal e escopo. | O manifesto registra a seleção. A retenção do cache expira entradas ociosas e preserva evidência imutável. |
| OKE, Versioned RAG e GraphRAG | Fontes revisadas e contratos versionados, ACL revalidada por consulta. | Bridge entrega referências opacas e limitadas. Revogação durante a leitura impede a emissão. A descoberta considera as relações autorizadas por quadro, produto, Grupo, projeto e revisão. |
| CB, Codex Bridge, Context Bridge e MCP | Sessão do host, ator, execução, revisão e capacidades aprovadas. A ponte de contexto implementa a leitura vinculada ao manifesto. | O adapter MCP recusa escrita, identidade fornecida pelo cliente e ferramentas fora do catálogo. O gateway confere assinatura, audiência e replay. |
| LTE, Local Tool Executor e plugins | Registry e SDK versionam capabilities e schemas. A política cruza membro do quadro, ator, projeto, plugin ativo e ação. | O broker limita caminho, argv e raiz Git. Acompanhamento e revogação ficam no host. O executor recebe apenas as permissões efetivas. |
| CVM, Card Version Manager | Revisão PostgreSQL e identidade G04. G05 vincula revisão ao Git. | O orquestrador confere o snapshot sob lock. Troca de ator ou revisão invalida a preparação. |
| PSR, Project State Registry | Declarações, observações e versões das projeções são entradas distintas. | DA, Diff Analyzer, delimita fatos e impacto. PCE, Project Consistency Engine, cruza dependências, fontes revisadas e impacto em `tools/orbit/consistency.mjs`. |
| DSR, Desired State Reconciler | Contrato desejado explícito mais PSR e PCE geram propostas rastreáveis com divergências e autoria. | Uma lacuna de evidência fica desconhecida. A aplicação passa pela autorização do fluxo proprietário. |
| MDD, Harness, Policy Engine, Validation Engine e IG, Integration Gate | Modelos, schemas, testes afetados, árvore, base e revisão independente vinculam o recibo à ação. | O gate recusa evidência obsoleta, política alterada ou conteúdo diferente. A decisão do orquestrador e o resultado da validação são registros separados. |

A versão, o checksum e o contrato de cada plugin governam sua ativação. DSR expõe dependências ausentes e ciclos para revisão. As operações de atualização e desativação dependem da autorização do catálogo e dos consumidores. Conhecimento recuperado tem papel de dado documental e a proposta registrada por um agente exige revisão independente.

O Core compartilha política pura, validação e adapter de saída. Forge hospeda ferramentas e desenvolvimento. Workspace exibe as capacidades filtradas e encaminha solicitações pelo gateway. O controle administrativo atual usa os ports de gestão do Workspace. A negação e a desativação impedem inclusive a chamada ao port de reinício. G11 responde pela implantação do supervisor CONTROL e pela autoridade física. O roteamento e os limites de conta do ACM continuam na camada autorizada de conectividade. Os testes de política de provedor exercitam a concessão local, o escopo de produto e a revogação. Operações reais de publicação exigem recibos e autorização humana.

## Mudança compartilhada

A leitura de configuração, a compilação de contexto e a gravação de evidências usavam padrões diferentes. Uma atribuição entre aspas podia expor a parte após um espaço ou vírgula. Em uma chave multilinha o cabeçalho era reconhecido na entrada e o corpo podia seguir para o diff. A política em `packages/orbit-core/src/domain/execution-resource-policy.ts` cobre o bloco até o fim, inclusive se truncado, valores entre aspas com escapes, tokens e cabeçalhos. A configuração aplica a verificação recursiva em `execution-input-validation.ts`. O adapter `execution-secret-redaction.ts` usa a mesma classificação de campos antes de persistir resultados. A redação antecede o corte de 64 mil caracteres. O link interno exato de seleção de cartão continua aceito pela detecção. O host resolve segredos do processo por nome de variável sensível e valor com ao menos oito caracteres. O mesmo limiar vale para a detecção e a redação.

A mesma política é projetada pelo Orbit CLI em Forge, Workspace, Gastro Oceânica e Rumo. Os quatro arquivos da primeira projeção e a spec de ferramentas foram conciliados a partir do pacote canônico e conferidos pelo hash final em G06_EVIDENCE.json.

O teste T35 em `execution/context-delivery.spec.ts` usa valores sintéticos. O texto JSON dentro das instruções mantém ação e permissões originais. Permissão inválida ou credencial aninhada falha na entrada. A saída conserva correlação e trechos públicos. O filtro cobre os formatos descritos e depende do controle de leitura na origem para outros conteúdos privados. Para reversão local, selecionar o pacote do baseline no candidato isolado, reprojetar e conferir os locks dos quatro consumidores. A mudança é de código e dispensa DDL. Os registros anteriores conservam o ciclo de retenção vigente.

## Verificação de T35

- Acesso cruzado e recuperação. `context-registry.spec.ts` rejeita revisão concorrente, troca de principal e Card fora do Grupo. `context-bridge-host.spec.ts` e `context-bridge-knowledge.spec.ts` cobrem revogação e contagens privadas. As fixtures PostgreSQL isolam o grafo da demanda e recibos de auditoria.
- Injeção e privilégio. O JSON fica como instrução textual no teste novo. O Discovery Journal rejeita aprovação e identidade injetadas. O adapter de provedor restringe ferramentas sobre texto externo. A auditoria de rotas e os testes de operações de ambiente cobrem ACL e negação antes de efeitos. Rumo recusa execução local.
- Git e ferramentas. `local-tool-executor.spec.ts` exercita um repositório temporário e rejeita outra raiz. Os testes de integração do índice rejeitam prova vencida ou modificada. O teste T35 compara o diff inteiro após filtragem.
- Logs e painel. A projeção SQL OAM restringe o quadro e omite conteúdo privado das decisões e descobertas. A primeira tentativa em cluster vazio retornou duas fontes indisponíveis. Com o bootstrap do Forge em PostgreSQL 16 descartável, as quatro verificações focadas passaram. A bateria inicial executada da raiz também precisou do tsconfig da API para carregar decorators. Os recibos registram os comandos corrigidos.

### Autoridade das ferramentas no host

A primeira bateria de Workspace devolveu duas recusas de leitura local que as fixtures antigas esperavam autorizar. A regra de produção já protegia o host. A spec canônica de local-tool-executor agora exercita leitura e Git no Forge e exige HTTP 403 com o código local_code_execution_unavailable nos outros hosts, inclusive quando a fixture passa um registry de desenvolvedor. A matriz de Forge foi reaproveitada pelo delta restrito à spec e a nova versão foi conferida separadamente em DEV. A execução de testes é serial, com prioridade reduzida, HOME de fixture, variáveis de conexão vazias e limite de heap por processo.

### Checagem operacional em DEV

Na raiz, executar o comando focal do roteiro e conferir o caso T35. Em ambiente DEV autenticado, usar a conta de teste do próprio operador no catálogo `GET /execution/catalog?project_id=<UUID>&board_id=<UUID>` da API Forge. Comparar permissões, executores e ações do quadro permitido com um quadro de teste sem vínculo do ator. A segunda leitura deve ser recusada antes da resolução do projeto. O teste de operações do Workspace verifica também a ausência de chamadas privilegiadas. A inspeção visual autenticada ficou sem execução. O roteiro automatizado usa fixtures, processos locais e SQL temporário.

### Reprodução do recorte SQL do painel

Usar o diretório dos binários nativos PG16 em `ORBIT_TEST_PG16_BIN` e executar o bloco com Python 3 na raiz. O próprio teste verifica a identidade física e usa um socket Unix privado. O esquema completo é necessário porque a projeção consulta múltiplas fontes.

```python
import os, tempfile, subprocess, pathlib, urllib.parse
bindir=pathlib.Path(os.environ['ORBIT_TEST_PG16_BIN'])
with tempfile.TemporaryDirectory(prefix="orbit-g06-") as d:
    env=dict(PATH=os.environ['PATH'],HOME=d,LC_ALL='C',TZ='UTC')
    def pg(binary,*args):
        return subprocess.check_output([bindir/binary,*args],env=env,cwd=d,text=True,timeout=30)
    assert 'PostgreSQL) 16.' in pg('postgres','--version')
    pg('initdb','-D',d+'/data','-U','fixture','-A','trust','--no-sync','--encoding=UTF8')
    try:
        pg('pg_ctl','-D',d+'/data','-w','-l',d+'/server.log','-o',f"-k {d} -c listen_addresses='' -c shared_buffers=16MB -c max_connections=8",'start')
        result=pg('psql','-h',d,'-U','fixture','-d','postgres','-Atc',"SELECT current_setting('data_directory'),current_setting('listen_addresses'),inet_server_addr() IS NULL")
        assert result.strip()==d+'/data||t'
        env.update(DATABASE_URL='postgresql://fixture@localhost/postgres?host='+urllib.parse.quote(d,safe=''),ORBIT_TEST_RUNTIME='dev',TSX_TSCONFIG_PATH='forge/app/apps/api/tsconfig.json')
        bootstrap=pathlib.Path('tools/orbit/regression.mjs').read_text().split('const bootstrap=`',1)[1].split('`',1)[0]
        subprocess.run(['node','--max-old-space-size=640','--import','tsx','-e',bootstrap],cwd='forge/app/apps/api',env={**env,'ORBIT_REGRESSION_DATA_DIRECTORY':d+'/data','TSX_TSCONFIG_PATH':'tsconfig.json'},check=True,timeout=70)
        subprocess.run(['node','--max-old-space-size=640','--import','./forge/app/node_modules/tsx/dist/loader.mjs','--test','--test-concurrency=1','--test-name-pattern=OAM projects persisted Integration Gate|OAM projects discovery proposals|^OAM restringe|retention expires only','forge/app/apps/api/src/architecture-observability.spec.ts','forge/app/apps/api/src/plugins/ai/knowledge-retention.spec.ts'],env=env,check=True,timeout=60)
    finally:
        if pathlib.Path(d+'/data/postmaster.pid').exists():
            pg('pg_ctl','-D',d+'/data','-m','fast','-w','stop')

```

## Resultado consolidado

2338 aprovados, 48 ignorados, 0 falhas pendentes em 2386 casos da matriz serial. T35 passou nos quatro runtimes. A compatibilidade de plugins, os quatro typechecks de API, a inspeção das projeções e os testes locais de PSR, DA, PCE, DSR e IG passaram. Consulte os comandos, tempos, hashes e exceções por runtime em [G06_EVIDENCE.json](G06_EVIDENCE.json). As suítes se sobrepõem. A seleção de impacto é uma matriz local e o aceite de produção depende da conciliação DEV e da aprovação aplicável.

O total consolidado incorpora a repetição de um caso de Rumo. O primeiro processo recebeu um ambiente limpo sem o diretório dos binários PG16. Ao informar a mesma instalação usada nas fixtures do Bridge, o arquivo de lembretes passou com relógio sintético e banco temporário. A linha de Rumo mantém o retorno original no recibo e referencia a execução corretiva em `checks.rumoPg`. Os casos ignorados explicitam restrições por runtime e pré-condições de banco. O resultado de T35 é local. O teste de catálogo autenticado continua disponível no roteiro para conferência do operador.

O comando de impacto em `impact.command` selecionou os quatro runtimes. O script de reprodução fica em `reproduction.runner`. A seleção de Forge manteve a bateria da política final e recebeu a revalidação isolada de Git e filesystem após a correção do contrato da fixture. O teste de produtos exige o binário PG16 indicado pelo operador. A baseline e os hashes ficam em `inputs` e `delta`. Os arquivos de entrega estão listados em G06_CHECKPOINT.json. O encerramento Git da etapa sucede a geração do roteiro e do despacho.
