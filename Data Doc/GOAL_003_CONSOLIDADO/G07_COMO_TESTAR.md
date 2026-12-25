# G07 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_CONSOLIDADO/G07_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. N04 · Bloqueio de regra de produto em host compartilhado
- Modo: fixture
- Local/comando/rota: nice -n 15 node --max-old-space-size=550 --test --test-concurrency=1 --test-reporter=spec tools/orbit/architecture-value.test.mjs
- Critérios: N04
- Pré-condições:
  - Git e Node locais, dependências TypeScript do Forge instaladas, diretório temporário disponível e raiz do repositório DEV.

Passos:
1. Executar o comando acima com serialização. A suíte cria seus próprios dados sintéticos.
2. Propor regra fiscal e integração de produto em arquivos de Core e Forge.
3. Conferir a saída do cenário e os nomes das provas em G07_EVIDENCE.json, campo focused.cases.

**Esperado:** O recibo bloqueia e orienta produto ou extensão.
**Observado:** A análise considerou import, identificador e literal alterado. A inspeção real da fixture bloqueou a mudança e preservou o checkout.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G07_EVIDENCE.json

## 2. N05 · Reúso e evidência de automação local
- Modo: fixture
- Local/comando/rota: nice -n 15 node --max-old-space-size=550 --test --test-concurrency=1 --test-reporter=spec tools/orbit/architecture-value.test.mjs
- Critérios: N05
- Pré-condições:
  - Git e Node locais, dependências TypeScript do Forge instaladas, diretório temporário disponível e raiz do repositório DEV.

Passos:
1. Executar o comando acima com serialização. A suíte cria seus próprios dados sintéticos.
2. Conferir o caso da primitiva geral e o expediente de automação com verificação e índice real temporário.
3. Conferir a saída do cenário e os nomes das provas em G07_EVIDENCE.json, campo focused.cases.

**Esperado:** Capacidade comprovada aceita no candidato. Lacunas, revisão vencida, privilégio e verba excedida bloqueiam.
**Observado:** A primitiva e a automação passaram no escopo da fixture. O índice fixou a árvore testada. A alteração posterior invalidou o ADR. A decisão concedeu zero autorização de release.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G07_EVIDENCE.json

## 3. N06 · Ciclos e contratos públicos
- Modo: fixture
- Local/comando/rota: nice -n 15 node --max-old-space-size=550 --test --test-concurrency=1 --test-reporter=spec tools/orbit/architecture-value.test.mjs
- Critérios: N06
- Pré-condições:
  - Git e Node locais, dependências TypeScript do Forge instaladas, diretório temporário disponível e raiz do repositório DEV.

Passos:
1. Executar o comando acima com serialização. A suíte cria seus próprios dados sintéticos.
2. Inspecionar a alteração da assinatura e o ciclo em fontes TypeScript do repositório descartável.
3. Conferir a saída do cenário e os nomes das provas em G07_EVIDENCE.json, campo focused.cases.

**Esperado:** Recusar ciclo, import privado e quebra de API. Informar testes e consumidores.
**Observado:** O analisador detectou mudança de assinatura pública, ciclo, autorreferência, dependência ausente e implementação privada. A importação por contrato manteve a fronteira.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G07_EVIDENCE.json

## 4. Catálogo de arquitetura no Workspace
- Modo: cli
- Local/comando/rota: node tools/orbit/architecture/generate-diagrams.mjs --check-projection
- Critérios: N04, N05, N06
- Pré-condições:
  - Raiz do checkout DEV e projeção gerada.

Passos:
1. Executar o comando de conferência.
2. Conferir na projeção o nó gate e os caminhos dos contratos e testes da análise de valor.

**Esperado:** A projeção reflete o mesmo nó do Integration Gate e a nova regra de avaliação.
**Observado:** Projeção sincronizada em 25 fluxos. O nó gate referencia a implementação e a suíte.
**Estado:** pass
**Evidência:** Data Doc/GOAL_003_CONSOLIDADO/G07_EVIDENCE.json
