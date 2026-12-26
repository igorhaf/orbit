# G35 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G35_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Confrontar inventário e regressões
- Modo: document
- Local/comando/rota: python3 -B scripts/goal003_closure.py --check
- Critérios: T01
- Pré-condições:
  - Git local na raiz, Python 3 com dependências do pacote e acesso de leitura às evidências versionadas.

Passos:
1. Conferir T01 no aceite consolidado, a baseline de G01 e a origem arquivada. Identificar as falhas originais em G33, as repetições e seus deltas.
2. Conferir a fonte em G01 e G33 no inventário consolidado. Comparar os hashes e os limites e observar as dispensas externas.

**Esperado:** Cobertura comprovada no escopo aplicável com rastreabilidade de cada bloqueio e resultado.
**Observado:** G01 mediu as APIs antes e depois, 171 casos web e oito verificações de tipos. G33 cobre os quatro produtos, contratos do Core e repetições das falhas de autorização e Git. P15 prova as mudanças de grafo por 15 testes de representação.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 2. Rastrear o Card até a próxima baseline
- Modo: document
- Local/comando/rota: python3 -B scripts/goal003_closure.py --check
- Critérios: T36
- Pré-condições:
  - Git local na raiz, Python 3 com dependências do pacote e acesso de leitura às evidências versionadas.

Passos:
1. Consultar Goal de feature, EVRs, aprovação, manifesto e refs em G25. Seguir rollout, conhecimento e reuso do baseline no ensaio de G16. Conferir a prova de recuperação de G09.
2. Conferir a fonte em G09, G12, G16, G24 e G25 no inventário consolidado. Comparar os hashes e os limites e observar as dispensas externas.

**Esperado:** Cobertura comprovada no escopo aplicável com rastreabilidade de cada bloqueio e resultado.
**Observado:** A sequência integrada de G16 passou no laboratório. A revisão complementar de G34 verificou a resolução das dependências e o mesmo artefato, a falha por autorização e a nova baseline. As reposições das provas integradas ocorreram em clone isolado.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 3. Conferir a matriz de migração e build por runtime
- Modo: document
- Local/comando/rota: python3 -B scripts/goal003_closure.py --check
- Critérios: T37
- Pré-condições:
  - Git local na raiz, Python 3 com dependências do pacote e acesso de leitura às evidências versionadas.

Passos:
1. Ler os quatro recibos em runtimes.receipts e os quatro builds em runtimes.records. Conferir os cinco casos Git por runtime, a suíte Bridge e coreRecheck em G33.
2. Conferir a fonte em G33 e G34 no inventário consolidado. Comparar os hashes e os limites e observar as dispensas externas.

**Esperado:** Cobertura comprovada no escopo aplicável com rastreabilidade de cada bloqueio e resultado.
**Observado:** Quatro builds com oito inicializações de schema passaram. As sete falhas do Forge e três de integração Git ficaram nos recibos iniciais. A prova por delta foi verificada pelos quatro ambientes e pelo Core. Browser dispensado no host.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 4. Reproduzir sem rede ou inferência
- Modo: cli
- Local/comando/rota: python3 -B scripts/goal003_closure.py --check
- Critérios: T38
- Pré-condições:
  - Git local na raiz, Python 3 com dependências do pacote e acesso de leitura às evidências versionadas.

Passos:
1. Executar o verificador em modo de leitura. Comparar totais e os blocos demarcados dos dois relatórios. Repetir e comparar os bytes.
2. Conferir a fonte em G01 e G35 no inventário consolidado. Comparar os hashes e os limites e observar as dispensas externas.

**Esperado:** Cobertura comprovada no escopo aplicável com rastreabilidade de cada bloqueio e resultado.
**Observado:** Inventário, dois blocos Markdown e a matriz de arquitetura reproduzidos em série sobre a mesma entrada. Cada comando retorna o delta e preserva os hashes de origem.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 5. Comparar §§53 a 57 e a retomada
- Modo: document
- Local/comando/rota: python3 -B scripts/goal003_closure.py --check
- Critérios: R23
- Pré-condições:
  - Git local na raiz, Python 3 com dependências do pacote e acesso de leitura às evidências versionadas.

Passos:
1. Confrontar a matriz de GOAL 001 e os cinco critérios de retomada em P16. Distinguir §§53 a 55 de §§56 e 57. Conferir o histórico Git versionado, as origens e o roteiro.
2. Conferir a fonte em P16 e G33 no inventário consolidado. Comparar os hashes e os limites e observar as dispensas externas.

**Esperado:** Cobertura comprovada no escopo aplicável com rastreabilidade de cada bloqueio e resultado.
**Observado:** O relatório traz as seções da matriz, entregas, Git, dependências e o roteiro de verificação para a entrega seguinte. Os pendentes de §§56 e 57 estão destacados.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 6. Verificar o critério de encerramento
- Modo: cli
- Local/comando/rota: python3 -B scripts/roadmap.py validate
- Critérios: R24
- Pré-condições:
  - Git local na raiz, Python 3 com dependências do pacote e acesso de leitura às evidências versionadas.

Passos:
1. Verificar P06, P15 e P16, os critérios parciais e o fechamento G33–G35. Conferir sintaxe do manifesto e a checagem de despacho. A contagem por si só não fecha o programa.
2. Conferir a fonte em P16 no inventário consolidado. Comparar os hashes e os limites e observar as dispensas externas.

**Esperado:** Cobertura comprovada no escopo aplicável com rastreabilidade de cada bloqueio e resultado.
**Observado:** P06 em R10, P15 em R21 e P16 em R24 permanecem parciais, com reflexo nos despachos G33, G34 e G35. A publicação em Git conserva o relatório intermediário.
**Estado:** blocked
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## 7. Limite das provas e ambientes
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/G35_RELATORIO.md
- Critérios: T01, T36, T37, R24
- Pré-condições:
  - Git local na raiz, Python 3 com dependências do pacote e acesso de leitura às evidências versionadas.

Passos:
1. Ler o escopo e os roteiros por titular em DEV e os recibos de dispensa do fornecedor.
2. Confirmar que o roteiro visual ficou disponível sem abrir navegador neste host.

**Esperado:** Separar o bloqueio de dependência dos limites de aceite externos.
**Observado:** Até segunda ordem, verificações com provedores reais, usuários, intervenção manual e prova externa foram dispensadas. Não houve execução de navegador, publicação em produção ou alteração operacional em produto. O resultado de ambiente efêmero permanece atribuído ao seu próprio corte.
**Estado:** not_run
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G35_EVIDENCE.json

## Bloqueios / como retomar
- P06 em R10, P15 em R21 e P16 em R24 permanecem parciais, com reflexo nos despachos G33, G34 e G35. A publicação em Git conserva o relatório intermediário. — escopo Validação formal de G35 e saída integral de GOAL 001, R24.; retomar quando Revisar o delta indicado em P06, P15 e P16. Recalcular as dependências de G33, G34 e G35 a partir dos recibos de sua competência, com gates em DEV e histórico preservados.. Evidência: G35_EVIDENCE.json · gates e G33_EVIDENCE.json · criteriaIndex
