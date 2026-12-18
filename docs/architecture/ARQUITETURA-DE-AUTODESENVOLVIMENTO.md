# Arquitetura de autodesenvolvimento da Orbita

Estado arquitetural após a migração administrativa de 2026-11-30. O Workspace é a superfície diária do sistema; Forge continua como executor exclusivo de código e fonte de verdade para conciliação de plugins.

## Responsabilidades

| Componente | Responsabilidade | Limite |
| --- | --- | --- |
| Workspace (`prod`) | Demandas e quadros, interface Codex, administração e monitoramento de todos os ambientes, inclusive Forge | Não inicia executores locais nem acessa diretamente os bancos dos outros produtos |
| Forge (`dev`) | Executa desenvolvimento solicitado pelo Workspace, mantém e concilia plugins, dependências, contratos, permissões, eventos e schemas | Execução não aprova nem promove alterações automaticamente |
| Core | Base limpa e faixa de validação da conciliação Forge → Core | Sem produto, runtime, aplicação, banco ou dados próprios |
| Produtos | Aplicações e dados isolados por domínio | Capacidades de IA só são carregadas quando declaradas e habilitadas |

Orbita Control foi descontinuado. Não há produto, runtime, serviço, quadro ou projeto de ambiente Control ativo. As capacidades administrativas antes associadas ao Control agora são compostas no próprio Workspace, sob seu runtime e banco.

## Fluxo de desenvolvimento

O Workspace registra demandas e apresenta a interface visual Codex. Conversas e execuções de cartões são enviadas ao Forge, que valida ator, alvo, revisão, manifesto de contexto, permissões e escopo de escrita. Workspace não executa desenvolvimento de código. O Core valida os plugins somente depois da conciliação Forge e sem plugins de domínio.

Os quadros de desenvolvimento fixos são Core e Workspace; demais quadros existem somente quando associados a um ambiente/produto com demanda. Cada quadro exige `boards.project_environment_id`; um ambiente pode ter vários quadros para organizar demandas e o vínculo a Grupo continua em `workspace_id`. Os quadros Gastro existentes são preservados.

Os sete cartões que estavam no quadro `Orbita Control · Requisitos de desenvolvimento` foram movidos para o Backlog do quadro `Workspace`. Os IDs e conteúdos dos cartões e a atividade associada foram mantidos. O quadro e o registro de ambiente `control` foram removidos do banco do Workspace.

## Operações administrativas no Workspace

O plugin `environment-management` e o plugin de interface `platform-operations` compõem as telas administrativas do Workspace. A API local expõe inventário e saúde dos processos, monitoramento RAG read-only, métricas de economia de IA, provisionamento, pipeline Forge → Workspace e rastreios externos. As rotas validam as permissões `environments.read` e `environments.manage`; não há mais ponte HTTP para uma API Control.

O catálogo operacional está em `workspace/app/apps/api/config/environment-catalog.json`. O histórico de planos e operações fica em `workspace/app/data/environment-management/`, fora do Git. Configurações e credenciais operacionais foram transferidas para o arquivo privado de ambiente da API Workspace; segredos não são gravados neste documento.

O provisionamento pode gerar um scaffold em `products/` e cadastrar o ambiente, mas não instala dependências, aplica migrations nem inicia processos. Quadros são criados pela API autenticada do próprio Workspace e recebem o vínculo obrigatório do ambiente e do Grupo. As opções de Grupo e ambiente são consultadas sob a sessão autenticada do usuário, sem token privilegiado compartilhado.

A tela de rastreios externos é servida em `/spider-operations`. O Workspace consulta o Forge por um token de serviço restrito. Demandas observadas precisam de evidência e revisão humana antes da criação de cartões. A execução do spider não habilita IA no Workspace.

A Loja apresenta o catálogo versionado do Forge e registra as operações solicitadas; instalação/remoção física só pode ser indicada como concluída após execução pelo Forge e validações Forge → Core. Não existe loja ou executor independente fora do Workspace e do Forge.

## IA e isolamento

A arquitetura de contexto, cache, recuperação e RAG só é montada em produtos que declaram capacidade de IA. Safdoulas, Suindá e Gastro não expõem IA; Rumo usa IA assistiva; Forge e Workspace usam IA para desenvolvimento. Monitoramento no Workspace é leitura de métricas dos ambientes autorizados e não ativa IA de produto.

Cada consulta RAG usa configuração de banco própria do runtime observado, conexão PostgreSQL read-only, timeout e schema daquele produto. Cache e dados de IA não atravessam produto, Grupo, ator ou escopo de autorização. Métricas de economia distinguem uso informado pelo provider de estimativas locais.

## Deploy e limites operacionais

O painel de pipeline acompanha a promoção Forge → Workspace, registra etapas, logs e bloqueios. Falhas bloqueiam a promoção antes da troca de versão. A operação local ainda depende do supervisor nativo do host; reiniciar API/Web pode causar indisponibilidade e não deve ser descrito como blue/green nem como rollback automático. Deploy sem interrupção exige supervisor externo, releases imutáveis, health checks e troca atômica de rota.

A remoção do Control não reiniciou nem alterou os outros produtos. As unidades `native-control-api.service` e `native-control-web.service` foram paradas para retirar o runtime legado.

## Validação desta migração

- API do Workspace compilada após a incorporação dos serviços administrativos.
- Quadro Control e projeto de ambiente `control` ausentes; os sete cartões aparecem no Backlog do quadro Workspace.
- Catálogo do Workspace contém Forge, Workspace e os quatro produtos ativos observados; Control não consta nele.
- Configuração privada da API Workspace contém catálogo, estado, telemetria RAG e conexão operacional com Forge; os valores não são expostos neste relatório.
- A validação final de builds, referências a caminhos legados, processos e respostas HTTP está registrada no relatório de migração associado.

O scaffold Core é uma proposta versionada em estado `candidate`, não uma aprovação. O gate Forge → Core valida o manifesto, a cópia física e o registry, e compila a estrutura entregue ao produto; somente um recibo externo atual registra aprovação. O gerador exige o recibo para prévia e escrita. O host registra contribuições de metadados e não executa ações ou serviços de plugins.
