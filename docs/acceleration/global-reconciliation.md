# Conciliação global antes da promoção

O Forge verifica a composição inteira e escolhe os testes por impacto. O CONTROL estável confere a autorização da mudança e a saúde do ambiente. O Workspace preserva a consulta, o plano e a validação local. O pedido antigo de atualização recebe HTTP 409. Mesmo um preflight de integração com todos os checks locais aprovados precisa de um recibo global para publicar.

## Conferir o escopo

No checkout limpo DEV execute `node tools/orbit/cli.mjs evolution inventory`. O inventário de configuração, topologia, Core, pacotes compartilhados, produtos e plugins registrados alimenta a matriz. Produtos novos entram pela descoberta do Workspace e pelo catálogo DA. Verifique `components`, `catalog`, `blockers`, o estado desejado e o observado. Um vínculo desconhecido ou uma versão ausente exige prova do responsável. A autoridade de operação deve ser independente da versão candidata.

O recibo de P07 vincula o analisador a uma revisão. Para cada candidato o Forge recompõe o impacto em relação à baseline, relê o catálogo e exige o mesmo digest no Gate, no conhecimento e em cada verificação. Um alvo de importação ambíguo pede revisão. Arquivo fora do escopo registrado precisa de decisão explícita. P06/R10 segue pendente.

## Avaliar um candidato em DEV

Use Node 22.22, Git, dependências previamente instaladas do Forge e o diretório local que contém os binários nativos PostgreSQL 16 de teste. Execute em série, com baixa prioridade e um núcleo. Use uma conta sem privilégio administrativo.

```bash
nice -n 16 taskset -c 0 node --max-old-space-size=480 --test --test-concurrency=1 tools/orbit/global-reconciliation.test.mjs
nice -n 16 taskset -c 0 node tools/orbit/cli.mjs evolution grg
```

O ensaio usa repositório temporário, fila local, PostgreSQL em socket Unix e processos de laboratório. O processo cria e encerra o seu próprio cluster. As quatro aplicações têm código das projeções compilado e verificações de tipos e testes selecionados pelo impacto. Forge e Workspace são os dois hosts HTTP do laboratório. Os outros produtos entram como consumidores compilados e testados. A réplica usa os mesmos bytes de HOMOLOG.

O retorno inclui os caminhos absolutos dashboard e evidencePath no diretório temporário privado. Abra o HTML no ambiente autorizado ou consulte o JSON diretamente. O operador confere os dois eventos, commit, tag, versão, hash, estado de saúde, baseline, causas de revalidação e recibos reutilizados. O painel distingue o estado observado na geração, o atraso, o dado desconhecido e bloqueios. Arquivos locais são instantâneos. Uma cópia de referência acompanha o relatório. A projeção estável no produto cabe a G29.

## Decisão, autorização e consumo

1. Partir de uma baseline observada e assinada. Fixar commit, árvore, branch da demanda, escopo e contrato de aceitação. Negar arquivos de outro trabalho, composição incompatível ou checkout adulterado.
2. Percorrer o registro completo. Aplicar o fecho de dependências, incluindo ciclos e consumidores de projeções compartilhadas. O cache vincula conteúdo, contrato, política, versão das ferramentas, contratos dependentes, configuração e revisão do analisador. A validade considera testes aprovados, hashes, emissor e expiração. Uma mudança de política específica invalida os consumidores alcançados. A atualização de prova preserva os pins de artefatos idênticos.
3. O Forge sela o manifesto com escopo, matriz e hash, commit pai, versão, origem, árvore, evidências e configuração. Revisão e supervisor independentes vinculam o mesmo conteúdo. Em HOMOLOG o host verifica o hash, a procedência, a vigência, a aprovação e o predecessor. Reconfere esses dados nas fases críticas de transferência. Migrations permitem expansão e reversão compatível.
4. A réplica exige o recibo ativo e saudável de HOMOLOG e confere novamente os bytes. Falhas levam à compensação com inventário e prova do último estado saudável. O host verifica o estado final antes de registrar a nova baseline sequencial com a matriz. A sincronização preserva DEV ocupado e cria uma nova geração para o grupo ocioso.
5. No CONTROL físico, o bootstrap externo e o adaptador de unidades exigem o inventário protegido do host e duas assinaturas distintas sobre a autorização da composição global. O corpo contém ambiente, alvo, operação, antecessor, hash homologado, versão, commit, validade, política e hashes da matriz. A autorização requer o handover aprovado, serviços saudáveis e evidência de produção independente. Somente o operador do host pode instalar essa raiz de confiança.

O passo determinístico coleta CPU e duração. As assinaturas e o planejamento ocorrem localmente. Os observadores HTTP e Undici contam requisições no recorte síncrono do gate. A projeção deixa o consumo desconhecido quando não há medição. A entrada analítica de R10 e as autorizações reais têm controle próprio. Nenhum controlador de IA decide a promoção.

## Monitoramento e arquitetura

```mermaid
flowchart LR
  DEV[Escopo DEV aprovado] --> DA[Diff Analyzer]
  DA --> IG[Integration Gate e GRG]
  PSR[PSR e catálogo] --> IG
  PCE[PCE e provas] --> IG
  DSR[DSR e observação] --> IG
  IG -->|pendência| HOLD[Recusa e precondições]
  IG -->|manifesto| HOM[HOMOLOG]
  HOM -->|saúde e mesmo hash| GRANT[Revisão e aprovação do CONTROL]
  GRANT --> LAB[Supervisor da réplica isolada]
  LAB -->|saúde| BSM[BSM e baseline assinada]
  BSM -->|preservar edição| NEXT[Próximo DEV elegível]
  IG --> OBS[Eventos do Gate]
  LAB --> OBS
  OBS --> OPA[OPA e OAM]
```

O monitor usa os nós registrados e a cadeia de eventos. O recibo do laboratório referencia essa cadeia na evidência de G09. O resumo local mostra os componentes, dependências e tempos de cada fase. O transbordo arquitetural de G11 e a migração de conectividade em G18 têm aprovações separadas.

## Verificações negativas

Use `node --test --test-concurrency=1 tools/orbit/evolution.test.mjs` com a variável de PostgreSQL 16 acima e um núcleo livre. Procure por alterado após homologação, replay, salto de homologação e rollback. Use `node tools/orbit/control-candidate.mjs test` para conferir a autoridade assinada com chaves efêmeras e os processos descartáveis. Edite somente os dados descartáveis da suíte. Uma composição real bloqueada requer novo inventário, resolução dos contratos listados e aprovações específicas.
