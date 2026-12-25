# G08 · Refatoração incremental do Forge e isolamento de extensões

**Validado em DEV local · N07, N08 e N09.** Forge preservou 70 plugins e o hash do catálogo com 110 leituras a menos. Na fixture, a extensão acionou apenas a API do novo produto. O pipeline bloqueou a regra específica no host e manteve as exigências de revisão após o reparo.

## Decisão arquitetural e transição

A referência é `main/45b996710224a01a0edc21da26383ad0a86d768a`. A branch filha `feature/G08` contém o candidato deste Goal. A identificação do fechamento pode ser recuperada com `git log -1 --format=%H -- "Data Doc/GOAL_003_CONSOLIDADO/G08_CHECKPOINT.json"`. A publicação do histórico segue o Principal. O Integration Gate de candidato, a promoção GRG e uma release têm autoridades próprias. Os recibos aprovados em Git temporário ficam restritos àquela fixture.

Usei o inventário G03, os contratos G06, a prova do gate G07 e o impacto versionado P07. Os hashes dos recibos, do despacho e dos inputs constam no JSON de evidência. O DA consultou a evidência de conhecimento disponível e selecionou 14 arquivos de teste da ferramenta. A única superfície web no plano foi a projeção do Registry do Workspace. O OKE registrou o impacto como `observed`. O compartilhamento de direitos, o executor de Cards no Forge e as fontes históricas seguem os contratos vigentes.

**N07.** O leitor estático de TypeScript já mantinha módulos por caminho. O filtro de definições lia novamente as declarações carregadas a partir de `main.ts` e o carregador repetia a leitura dos candidatos. Agora o filtro usa o texto do módulo e entrega o texto observado ao parser em caso de falta. O verificador global reutiliza a comparação de plugins do catálogo. O parser local compartilhado permite consultar a fronteira sem dependência circular entre catálogo e gate. A chave dos metadados inclui as duas fontes extraídas. O inventário reverso inclui os novos insumos e o verificador acompanha essas mudanças por escopo.

| Amostra DEV em processo novo | Base 45b99671 | G08 |
| --- | ---: | ---: |
| Arquivos distintos | 675 | 675 |
| Chamadas de leitura da API | 786 | 676 |
| Bytes devolvidos | 4487467 | 3742407 |
| Segundos | 0.677 | 0.773 |
| Pico RSS em KiB | 179576 | 177980 |

O resultado serializado sem metadados de cache tem SHA-256 `a5c3321375f76d0008c0e87de2fc4abb83eb280e24ca8b2cdd2e349899f45263`, com o mesmo conjunto de contratos e zero erros. A redução observada foi de 14.0% das leituras e 745060 bytes. A amostra final foi mais lenta. O benefício demonstrado é de E/S lógica. O teste mede uma execução local com `cache:false`, sujeito a variação de calendário do sistema e cache do SO. O scanner não precisa acionar IA. Tempo e RSS do processo foram medidos localmente. Custos do provedor indisponíveis.

**N08.** Antes, o catálogo e a chave de inventário conheciam um único nome de arquivo de domínio. O Forge continua com o registro histórico de sete interfaces. O novo leitor descobre manifestos locais estáticos via convenção na API do produto. Uma interface declara dono, versão, origem, composição e dependências. O catálogo cruza as declarações com o plugin registrado sem importar seu código. A validação global conserva a exigência do registro histórico, verifica compatibilidade, rejeita colisões e presença indevida no Forge. Uma leitura restrita a um runtime fornece somente uma visão parcial.

A fixture descobre o perfil físico de new-shop pela configuração normal. O adaptador lança erro se alguém o executar durante a leitura. O host conserva o mesmo fingerprint e o impacto do produto não gera projeções. O plano inclui somente `new-shop:api:typecheck`. O teste demonstra a seleção de validação local, não mede o tempo de compilação de um produto comercial. Mudanças em porta compartilhada, pacote, projeção ou dependência exigem reanálise dos consumidores. O contrato de extensão é opcional para produtos sem manifesto e conserva o formato da Gastro. Recuperação gradual consiste em corrigir o manifesto ou retirar a definição e seu registro juntos no produto, verificar o catálogo completo e repetir o impacto. O teste recuperou a compatibilidade depois de remover o registro indevido do Forge.

**N09.** O DA usa a coleta de importações do próprio impacto. A revisão de destino combina paths, declarações alteradas, identidades configuradas de produtos, fronteiras de importação e ciclos. A proposta e os motivos entram em `structural.boundary` e no digest do impacto antes de OKE, PCE e DSR. Uma regra de produto inserida no host gerou recusa por proprietário incorreto, sugestão de destino e impedimento de conciliação no DSR com delta. O plano de validação interrompeu a execução antes dos subprocessos. A inspeção do índice temporário bloqueou o candidato. Mover a regra ao produto e injetar a capacidade no host removeu esse motivo. O recibo voltou a exigir revisão independente. A classificação estática orienta a revisão e pode deixar chamadas indiretas e integrações dinâmicas pendentes.

O Integration Gate utiliza esse recibo na inspeção do candidato e na trilha de promoção que consome o DSR. O estado de fronteira entra nos motivos de revisão, nos testes seriais de tooling e na chave de evidência. Há prova local de recusa no índice e da certificação Git de uma alteração compatível em checkout descartável. A promoção global determinística e incremental pertence ao G12. A prova de G08 entrega a decisão de bloqueio para esse consumidor. O Registry associa plugins e análise de impacto aos dois módulos novos. A projeção do Workspace acrescenta duas referências. A verificação serial do grafo conferiu os 25 fluxos, sem inspeção de navegador.

## Compatibilidade e limites da validação

- O plano do DA foi coberto integralmente. A bateria principal registrou 262 aprovações, zero falhas e um caso condicionado ao diretório externo de topologia. A repetição do delta do catálogo e do gate passou em 105 casos após a inclusão do perfil físico. A bateria complementar registrou 40 aprovações, incluindo scaffold, compilação do host copiado, provisionamento transacional em fixture e sincronização de pacotes.
- A compatibilidade verificou os quatro runtimes e seus contratos funcionais. O Core verificou o plano em duas fases. O teste de tipagem do Workspace, os quatro testes do gráfico e a checagem da projeção passaram.
- A bateria de host teve 31 aprovações em 32 casos. A bateria com PostgreSQL 16 nativo descartável registrou 47 aprovações em 49, incluindo migrações, conciliação de Cards, preservação de arquivados e rejeição de sucessor Git sem certificado. O banco temporário foi encerrado. O transporte para Forge foi simulado. Os dois casos reservados a produto foram ignorados no host de engenharia. A recusa de execução de código foi exercitada também em Rumo. Os conjuntos compartilham casos e as contagens são por execução.
- A carga foi serial com prioridade baixa, prazos e limites de heap. O JSON registra as repetições, o comando por bateria, tempos, consumo máximo, skips e limitações. O contrato de R10 permanece parcial em P06. A continuidade de R11 em P07 foi verificada pelos hashes do impacto e testes de integração. Não houve publicação operacional, gravação de Cards reais ou migração de ambientes.
- A próxima etapa nominal é G09. O ticket produzido pelo controlador decide elegibilidade. O objetivo consolidado requer nova seleção e retomada manual.

## Arquivos para consulta

- [Medição](G08_MEDICAO.mjs), [evidência](G08_EVIDENCE.json), [checkpoint](G08_CHECKPOINT.json) e [como testar](G08_COMO_TESTAR.md).
- [Progresso](../PROGRESS.md), [cobertura](../COVERAGE_REPORT.md), [despacho](DESPACHO_ATUAL.json) e [referência do catálogo](../../docs/acceleration/catalog.md).
- O campo files do checkpoint lista o delta completo. Os campos inputs e candidate no JSON dão os hashes da execução. O SHA de entrada identifica a base de comparação. Os testes N08 e N09 usam diretórios de teste isolados e dados sintéticos.
