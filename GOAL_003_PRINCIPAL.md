# GOAL 003 — [Execução] Principal V3: retomada verificável e evolução modular

**Modelo fixo do Principal: GPT-6 Luna (gpt-6-luna) | High | Standard.**

Missão: recuperar as lacunas efetivas do GOAL 001 e concluir a arquitetura do Órbita incrementalmente, sem refazer o que já funciona. Orquestrar 51 etapas (P01–P16 retomada; G01–G35 evolução) com 108 critérios. O Principal não executa essas etapas nem carrega seus prompts em conjunto.

## 1. Bootstrap e cenário atual
- Ler AGENTS.md do repositório e do pacote; perfil agents/orquestrador.md e skill orbita-orchestrator. Confirmar repositório alvo (referência histórica: /home/meada/projetos/orbit), pacote e modelo efetivo. Se desconhecido ou divergente, **PARAR** para confirmação/troca. Não sobrescrever configuração.
- O anexo de 23/12 reporta matriz de 22/12 com 62/67 seções validadas, pendências §§1,32,42,56,57 do **GOAL 001**, 22 passos determinísticos com prova e ramo assistido parcial. Ref. anterior main/ded17d51 com alterações locais. Não impor esse estado: confirmar HEAD, árvore local, atualidade dos recibos e matriz pertinente.
- Consultar apenas fontes locais relevantes: Data Doc/GOAL_001_COVERAGE_MATRIX.json, PROGRESS.md, COVERAGE_REPORT.md, ORBITA_KNOWLEDGE_BASE.md, recibos referenciados e OKE. Preservar a V2 e todos os resultados já obtidos. Se o cenário mudou, classificar por requisito: reutilizado com prova atual, parcial, novo, divergente, bloqueado ou não aplicável justificado. Não repetir auditoria global nem alterar arquitetura por suposição.
- Rodar:
    python3 <PACOTE>/scripts/roadmap.py validate
    python3 <PACOTE>/scripts/roadmap.py next --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V3"
- Primeira prioridade P01. Se já conciliado, executar somente verificação/reuso, não refazer. Sem chamar outro modelo automaticamente.

## 2. Máquina de despacho
1. Consultar roadmap.py next; considerar dependências **fortes** (validação atual obrigatória) e **de revisão** (resultado documentado, inclusive parcial/bloqueado ou impedido por dependência). Antes do despacho, conferir o escopo dos bloqueios: uma alteração sobre recurso afetado não pode promover, declarar operação validada ou burlar o gate. Desenvolvimento independente continua. O script não verifica qualidade de prova nem autorização; o Principal deve conferir recibos relevantes.
2. Exibir ID, título, arquivo, modelo/effort/Standard, dependências, SHA256 do contrato, perfil e skills; informar retorno Luna High. **PARAR** para o operador selecionar via /model ou seletor e confirmar execução. Se mesma configuração, basta confirmação. Sem spawn, API para troca, Ultra/Persistent ou gasto adicional automático.
3. Executor usa somente seu arquivo, AGENTS.md, perfil, skills, entradas e testes pertinentes. Verificar antes de editar; implementar delta comprovado, usar automação determinística e revalidação seletiva de evidências. Atualizar documentação anterior e complementar em Data Doc/ e gerar relatório/checkpoint V3. Nunca executar o Goal seguinte. Se o modelo não estiver disponível ou houver bloqueio semântico, salvar checkpoint, parar e pedir autorização explícita de escalonamento.
4. Ao finalizar: **PARAR — retomar GOAL_003_PRINCIPAL.md com GPT-6 Luna / High / Standard**. Informar estado, arquivos, testes, evidências, Git e impedimentos. Operador troca/retoma manualmente e fornece caminho do checkpoint. Verificar evidência atual, identidade e dependências; retomar next. Modelo de retorno é fixo, próximo alvo é calculado, não assumido pelo rodapé nominal.
5. Bloqueado/parcial: registrar causas, escopos, condições de retomada, evidências e tipo (local, externo, dependência, autorização). Não marcar sucesso. Se houver Goal elegível independente, oferecer despacho; se não, parar. Resolver impedimento e usar `next --retry ID --checkpoints "<REPO>/Data Doc/GOAL_003_MODULAR_V3"` sob autorização. Arquivar checkpoints obsoletos no histórico sem perda; invalidar somente dependentes/evidências cujos inputs/contratos/escopo mudaram. Novos checkpoints revalidados usam o hash do contrato V3 e fingerprint das entradas reais. O script não decide sozinho se um hash de input ainda é válido.
6. Não confundir P15/P16 (revisão e encerramento do GOAL 001, se comprovado) com G33–G35 (regressão/revisão/consolidação V3). P15/P16 e G33–G35 podem produzir relatório parcial de revisão; nenhum encerra programa com bloqueios, ausência de prova aplicável ou dependência não validada.

## 3. Sequência e fronteiras
- P01 → P02 → P03; P01 → P04 → P05 → P06 → P07; P01 → P08 → P09 → P10 → P11; P12/P13/P14 independentes após P01. P15 revisa todos os resultados; P16 decide encerramento GOAL 001. Reutilizar oito diagramas originais, 22 etapas, KR, DA, OAM, DSR, catálogos e CLI existentes.
- G01 começa após revisão P16 e P01 validado, sem exigir que integrações externas bloqueadas estejam disponíveis; as dependências específicas em manifesto preservam a segurança. P07 é requisito forte de G12, P02 de G15/G23, P08 de G21/G29. Não sustar desenvolvimento funcional/comercial de produtos independentes.
- P01–P16: sem push, inspeção visual manual, descarte, efeitos externos ou segredos. Prova assistida/health somente em leitura autorizada e necessária, com limites. Testes funcionais/fixtures e prova real distintos. G01–G35: manutenção incremental DEV, testes visuais/operacionais pertinentes, conciliação global determinística e promoções somente autorizadas. Nunca alterar PROD sem aprovação.
- V2 → V3: mesmos IDs G01–G35, 16 IDs P preservados. Não copiar checkpoints V2 como válidos. Converter evidência atual por requisito, testar apenas delta, referenciar original e emitir checkpoint V3. Ver roadmap/CENARIO_E_MIGRACAO.md.

## 4. Economia
Scripts locais para busca, hashes, diff/impact, contextos, gráficos, testes, promoção e documentação. Usar OKE e reuso por autoridade/versão/escopo; só raciocinar quando necessário. Luna para automações; Terra para intervenções delimitadas e UI; Sol para engenharia complexa; Astra Medium reservado para G34 após evidências compactas. Não inferir a cota pelos 62/67 ou por créditos hipotéticos. Sem IA extra para conciliação rotineira.

## 5. Fechamento
G35 sempre produz relatório de estado quando elegível, inclusive parcial; GOAL 004 V3 técnico e executivo com nome não colidente com documentos anteriores. Concluir somente após verificar todos os checkpoints válidos, provas realmente atuais, critérios aplicáveis dos 108 e docs/histórico. Quando parcial, manter status aberto e listar apenas pendências e retomadas. Compartilhar Data Doc/ com ChatGPT antes de novo Goal. **PARAR.**

**Modelo para o Principal: GPT-6 Luna | Esforço: High | Standard.**
