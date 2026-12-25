# G04 · Identidades no Workspace

## Autoridade e numeração

A migração 347 pertence ao banco do Workspace. A chave técnica continua sendo o UUID do Card. O quadro aponta para project_environments.id e o catálogo gera PRJ para esse projeto de ambiente. O projeto de IA continua separado. A chave técnica do repositório é git_repositories.id, independente do nome, pasta ou URL. Cada versão V é a revisão no escopo do Card e pode ser localizada pelo par UUID e revisão. Agentes usam conta, namespace e chave. O registro de componentes vincula UUID à chave estável do catálogo. REL é reservado no primeiro recibo da release, sem inferir publicação.

O PostgreSQL reserva um serial por tipo através de UPDATE com bloqueio da linha até o commit. O histórico workspace_identities conserva a associação após exclusão. O trigger inclui criação direta, cópias e entrada por integração. Para o acervo anterior à migração, os primeiros números seguem a ordem das chaves existentes. A aparência de um número no título jamais reserva um ID. A importação comum recebe código novo e a reinserção de UUID reservado falha. O contador aceita lacunas e cresce além dos cinco dígitos. Mudança de quadro pode trocar o projeto exibido e conserva a identidade do Card. O espelho mostra a referência da origem.

Aplicar pelo migrador versionado do Workspace em janela que comporte bloqueio de escrita e backfill. Antes de migrar, a administração deve confirmar banco, papel e escopo. Apenas o escritor oficial pode receber a configuração PostgreSQL orbit.identity_namespace com valor OFFICIAL. HOMOLOG e o padrão DEV recebem prefixos aleatórios. Usar bancos criados de forma independente para cada namespace. Um clone integral herda o prefixo e exige isolamento de escrita. Impedir por ACL que consumidores editem o relógio ou o livro de reservas. Preservar a migração aplicada ao voltar o aplicativo à versão anterior. A reversão integral em DEV usa o snapshot prévio com os escritores parados.

## Backup e recuperação

1. Manter um único escritor autorizado. Antes de liberar números, reservar blocos sob controle administrativo e guardar o teto duravelmente fora do banco, inclusive reservas de importação. A alocação por si só só registra valores no banco. Para impedir perda de reservas entre snapshots, manter WAL e registros externos suficientes para provar o maior valor concedido. Interromper a recuperação se faltar esse limite.
2. Com os escritores isolados, consultar `SELECT jsonb_agg(to_jsonb(r) ORDER BY kind) FROM workspace_identity_reservations r;` e guardar o resultado autenticado junto ao inventário de reservas externas. Para cada tipo, usar o maior teto comprovado no mesmo namespace. Um backup antigo sozinho pode omitir Cards já excluídos.
3. Restaurar em banco descartável sem conexão da aplicação. A função administrativa `SELECT workspace_restore_reservations($1::jsonb)` recebe o array completo por bind. Ela valida os sete tipos e prefixos e concilia serial máximo, contador e pisos externos. Executar sob papel de manutenção. Confirmar pela visão que cada teto foi atingido. O operador responde pela autenticidade e atualidade do recibo. Um limite ausente exige manter o escritor isolado.
4. Para auditoria, gerar a projeção com `SELECT kind,entity_key,serial_no,code FROM workspace_identities ORDER BY kind,serial_no;` em ambiente autorizado. Proteger o export com as ACLs da origem. O JSON opcional é reconstruível por consulta.

## Referências e aceite em DEV

A tabela workspace_delivery_refs aceita vários resultados por Card e revisão. Preserva o caminho relativo, repositório, branch, SHA integral de origem quando conhecido, resultado, SHA-256 do manifesto, execução opcional, tag e UUID da release. Exige vínculo do commit, revisão e execução aplicáveis. O histórico Git exibe referências recebidas e permite abrir o diff. G05 é responsável por produzir manifests e tags reais. O cadastro da entrega por SQL em fixture comprova o contrato de leitura. G11, G27 e G29 devem conferir as projeções operacionais conforme suas telas e fontes autorizadas.

Na raiz do monorepo com Node, dependências do Workspace e PostgreSQL 16 local, substituir o diretório dos binários e executar em série

```bash
ORBIT_TEST_PG16_BIN=/caminho/absoluto/pg16/bin nice -n 15 node --import ./workspace/app/node_modules/tsx/dist/loader.mjs --test --test-concurrency=1 tools/orbit/workspace-identity.postgres.test.mjs
```

O teste cria clusters temporários com socket privado, dados sintéticos, backup e banco restaurado. Mede a alocação concorrente, escopo da busca e o HTML React do quadro e detalhe. O exemplo de operador em DEV exige banco isolado migrado, conta autorizada, quadro, lista e um vínculo Git já registrado para o cenário com commit.

1. Abrir o quadro em `/board/<UUID-do-quadro>`. Criar dois Cards e conferir projetos e códigos distintos de Card. Consultar um código em `/search` e abrir o resultado.
2. No detalhe, copiar o número e conferir V001 na revisão inicial. Renomear, reabrir e conferir estabilidade. Ver o histórico de revisões e a associação de Git quando disponível. Copiar o hash e comparar com a referência completa do repositório.
3. Para execuções existentes, consultar o histórico e o console. Em `/architecture`, filtrar pelo UUID do Card e da execução autorizada e conferir trajetória e impacto de conhecimento. A ausência de telemetria deixa a observação desconhecida. Esta etapa não gerou atividade externa nem inspecionou telas autenticadas.

Para revisar as alocações em DEV executar `SELECT * FROM workspace_identity_reservations ORDER BY kind;`. A promoção e a restauração de um ambiente real exigem recibos de autoridade e isolamento do G03.
