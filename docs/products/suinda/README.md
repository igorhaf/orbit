# Suindá

Suindá é a plataforma de cursos construída sobre Orbita. Esta pasta contém sua execução isolada; o código em `app/` pertence ao monorepo Orbita e à branch única `main`.

## Mapa

| Caminho | Conteúdo |
| --- | --- |
| `app/` | Aplicação Suindá versionada no monorepo |
| `data/config/` | Configuração local privada da API |
| `data/backups/` | Backups locais do produto |
| `data/sessions/` | Estado local de sessões de execução |

Processos, configuração, banco PostgreSQL e dados do Suindá permanecem isolados dos demais produtos. A execução é nativa no host, sem Docker/Compose. Não mova `app/` para outro repositório nem misture seus dados com outros ambientes.

## Endereços locais reservados

| Serviço | Endereço |
| --- | --- |
| Interface no shell Orbita | <http://localhost:3003/suinda> |
| API / health | <http://localhost:4004/health> |
| PostgreSQL dedicado | `127.0.0.1:5434` |

As portas são reservas do perfil local e não garantem que exista processo ativo. Para operar serviços, consulte as unidades nativas e os endpoints de saúde.

## Estado do produto

A matriz reconciliada em `app/docs/suinda/REQUISITOS.md` e `app/SUINDA.md` registra implementação, itens parciais e dependências externas; essa classificação não prova homologação. O usuário pediu que o trabalho prossiga usando dados sintéticos enquanto as dependências externas ficam de fora.

O runner documentado em [`app/docs/suinda/INTEGRACOES-DEMO.md`](app/docs/suinda/INTEGRACOES-DEMO.md) mapeia cenários sintéticos. Isso valida contratos com fixtures, não configura provedores nem substitui homologação externa.

## Documentação fonte

- [Visão geral, decisões recentes e histórico do Suindá](app/SUINDA.md)
- [Arquitetura e decisões de plugins](app/docs/suinda/ARQUITETURA.md)
- [Requisitos reconciliados](app/docs/suinda/REQUISITOS.md)
- [Auditoria por requisito](app/docs/suinda/AUDITORIA-BULLETS-2026-10-25.md)
- [Cenários com dados sintéticos e limites](app/docs/suinda/INTEGRACOES-DEMO.md)
- [Simulação ROOT dos perfis](app/docs/suinda/SIMULACAO-PERFIS-ROOT.md)
- [Acessibilidade e evidências](app/docs/suinda/VALIDACAO-ACESSIBILIDADE.md)
- [Pré-requisitos externos restantes](app/docs/suinda/PRE-REQUISITOS-EXTERNOS.md)

## Operação

Abra `app/` para desenvolvimento e leia [`AGENTS.md`](../../../AGENTS.md) antes de editar. O seed genérico da API cria/atualiza uma conta ROOT Orbita; ele não é um seed de demonstração do Suindá.
