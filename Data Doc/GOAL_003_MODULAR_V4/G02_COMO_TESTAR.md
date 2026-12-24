# G02 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/G02_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Conferir referências e histórico dos projetos externos
- Modo: cli
- Local/comando/rota: node tools/orbit/cli.mjs topology --baseline 3ca8afea4030ec4913795654a84a06d48f465344 --directory ../orbit-g02-candidate
- Critérios: T10
- Pré-condições:
  - Raiz do Orbit com Git completo, Node e dependências locais do Forge disponíveis.
  - Para auditoria externa, use a área privada local já preparada ou crie uma nova com --apply na baseline indicada.

Passos:
1. Executar o comando indicado. Se a máquina for nova, usar primeiro o mesmo comando com --apply e um nome de destino livre.
2. Comparar projects[].sourceTree com git -C ../orbit-g02-candidate/trees/rumo-dev rev-parse HEAD^{tree} e repetir em gastro-oceanica-dev.
3. Conferir branchLink, desired, mounted e deployed em targets. Conferir o registro por projectEnvironmentId e registryLink.

**Esperado:** verified-local, árvores iguais, branches distintas e estado operacional explícito.
**Observado:** Duas árvores idênticas às respectivas origens, 62 commits por produto, 15 branches, 18 alvos e três montagens DEV. Os produtos aguardam remotes autorizados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G02_EVIDENCE.json

## 2. Verificar isolamento e repetição
- Modo: fixture
- Local/comando/rota: ORBIT_TOPOLOGY_FIXTURE=../orbit-g02-candidate node --test tools/orbit/topology.test.mjs
- Critérios: T10
- Pré-condições:
  - Raiz do Orbit com Git completo, Node e dependências locais do Forge disponíveis.
  - Para auditoria externa, use a área privada local já preparada ou crie uma nova com --apply na baseline indicada.

Passos:
1. Reservar o loopback local para a fixture e executar o comando indicado.
2. Conferir a contagem de testes e as negativas de colisão.

**Esperado:** Sete aprovações com a fixture local, colisões rejeitadas e repetição idêntica.
**Observado:** 7/7. Vinte portas de loopback e dez áreas de dados sintéticos isoladas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G02_EVIDENCE.json

## 3. Exercitar contratos nas cópias externas
- Modo: cli
- Local/comando/rota: ../orbit-g02-candidate/trees/<produto>-dev/app
- Critérios: T10
- Pré-condições:
  - Raiz do Orbit com Git completo, Node e dependências locais do Forge disponíveis.
  - Para auditoria externa, use a área privada local já preparada ou crie uma nova com --apply na baseline indicada.

Passos:
1. Na raiz definir export ORBIT_ROOT="$PWD".
2. Em cada diretório app externo de rumo-dev e gastro-oceanica-dev executar NODE_PATH=$ORBIT_ROOT/forge/app/node_modules TSX_TSCONFIG_PATH=apps/api/tsconfig.json node --import "$ORBIT_ROOT/forge/app/node_modules/tsx/dist/loader.mjs" --test --test-concurrency=1 apps/api/src/plugins/core-compatibility.spec.ts apps/api/src/plugins/contract.spec.ts
3. Conferir as contagens e os testes de rejeição de versão do Core.

**Esperado:** Todos os contratos passam nos dois projetos.
**Observado:** 14 testes passaram em Rumo e 13 em Gastro Oceânica, zero falhas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_MODULAR_V4/G02_EVIDENCE.json
