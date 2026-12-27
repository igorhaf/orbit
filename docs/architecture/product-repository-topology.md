# Topologia Git dos produtos Orbita

## Repositório principal

O repositório principal contém a base operacional estável do Orbit, o supervisor e a BIOS na raiz, manifests de composição, contratos comuns e ferramentas de integração. Sua branch operacional é `main`. Ela executa o Workspace, Forge e Core estáveis usados para administrar a criação, revisão e validação de mudanças nos produtos.

## Repositórios de produto

Cada componente versionado separadamente tem um checkout independente dentro de `products/`, um repositório Git próprio e três branches permanentes:

| Branch | Uso |
|---|---|
| `<produto>-dev` | Desenvolvimento e testes do próprio produto no ambiente DEV isolado. |
| `<produto>-hom` | Validação do candidato em HOMOLOG. |
| `<produto>` | Versão de produção. Equivale a `main` no repositório daquele produto. |

Aplicações e pacotes previstos incluem Workspace, Forge, Core, Gastro Oceânica e Rumo. Core é fonte compartilhada e faixa de validação, sem runtime de produto. Os nomes concretos dos repositórios e os remotes ficam configuráveis no Workspace. Remotes de produto permanecem vazios até o operador os cadastrar.

O Git principal não rastreia outro repositório como pasta comum. O manifesto principal mantém identidade, localização, branch, remote opcional e commit fixado de cada componente. Checkouts físicos vivem sob `products/<id>`. Não instalar por symlink, submodule ou projeção que oculte de qual commit veio o conteúdo.

## Fluxo de trabalho

O Orbit operacional em `main` é a ferramenta estável usada para desenvolver e revisar os produtos. Execuções por Card escrevem no branch `<produto>-dev` por meio do Forge e usam o ambiente DEV isolado daquele produto. Uma Feature Goal pode criar branch filha temporária a partir de `<produto>-dev`. Trabalho direto em `<produto>` fica proibido.

Promoções seguem DEV → HOMOLOG → produção. O Control na raiz prepara uma composição imutável com commit e árvore de cada repositório, versões, dependências, checks e recibos. Ele apresenta a ação de sincronizar os branches de produção dos produtos somente após homologação e autorização. Atualizações multi-repositório são retomáveis, registram sucesso ou falha por destino e preservam alterações concorrentes. Não fazem force-push nem movem branches silenciosamente.

Branches podem iniciar no mesmo commit-base. Após desenvolvimento, os commits divergem. Igualdade entre ambientes significa correspondência com os candidatos aprovados para cada estágio, não identidade permanente dos três branches.

## Configuração

O Workspace oferece configuração autenticada por operador para cada repositório e estágio. A tela registra nome lógico, local de checkout, remote opcional, branch, estado da conexão e commit observado. Não coleta nem persiste credenciais nos manifests ou arquivos versionados. URLs de remote podem permanecer vazias. Com remote vazio, verificação e teste locais permanecem disponíveis e publicação externa aparece como não configurada.

## Migração do monorepo

Antes de extrair os repositórios, preservar uma cópia completa verificável da história e alterações locais. Extrair arquivos com histórico quando possível, registrar a correspondência entre commits antigos e novos e verificar os owners e projeções compartilhadas. Manter um manifesto global para identificar uma composição coerente através dos repositórios.

Não migrar dados operacionais entre ambientes. Cada produto mantém banco, portas, credenciais e processos próprios. Uma pasta de produto não implica permissão para acessar recursos de outro ambiente.

## Corte preservado

O backup pré-extração em `../backups-orbit/releases/orbita-monorepo-pre-split-2026-12-26` contém `orbit-history.bundle`, patch binário das alterações versionadas locais e arquivo compactado dos documentos não rastreados. O bundle foi validado por `git bundle verify`. A cópia externa não é um remote nem uma publicação GitHub.
