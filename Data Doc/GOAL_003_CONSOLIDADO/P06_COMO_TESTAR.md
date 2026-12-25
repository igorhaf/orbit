# P06 — Como testar ou checar
Estado declarado: parcial
Relatório: Data Doc/GOAL_003_CONSOLIDADO/P06_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. R10 — conferência dos grupos e das limitações
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_CONSOLIDADO/P06_GRUPOS_RASTREIO.json
- Critérios: R10
- Pré-condições:
  - Python 3 e arquivos de evidência do repositório

Passos:
1. Executar python3 -c "import json; x=json.load(open('Data Doc/GOAL_003_CONSOLIDADO/P06_GRUPOS_RASTREIO.json')); print(len(x['groups']), sum(g['candidate'] for g in x['groups']))"
2. Consultar P06_GRUPOS_PRELIMINAR.md e os campos current_review, historic_source, historic_destination e historic_tests de cada grupo.
3. Comparar os hashes históricos em P06_HASH_HISTORICO.json e manter a pendência caso divirjam.

**Esperado:** 29 grupos e quatro candidatos com fontes, revisão e lacunas; identidade histórica não comprovada é mantida como pendente.
**Observado:** 29 IDs únicos, quatro candidatos, oito hashes atuais iguais ao histórico. Identidade histórica e cobertura por símbolo ainda não comprovadas.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/P06_REVALIDACAO.json

## Bloqueios / como retomar
- Captura histórica truncada e referenceHash divergente; versões originais do analisador não localizadas nas buscas registradas. — escopo R10, identidade dos 29 grupos e quatro candidatos históricos; retomar quando Obter snapshot e analisadores originais, reproduzir referência e reconciliar individualmente bindings e testes por símbolo.. Evidência: Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P06_HASH_HISTORICO.json
