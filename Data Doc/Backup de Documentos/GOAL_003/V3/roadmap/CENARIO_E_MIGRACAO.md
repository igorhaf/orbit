# Decisão V3 — mudar a ordem, não recomeçar a arquitetura

## Base documentada
O arquivo recebido em 23/12/2026 reporta 62/67 seções validadas na matriz de 22/12, cinco pendentes (§§1,32,42,56,57) e 22 passos com evidência determinística, assistido parcial. Não é prova independente de código nem medida de esforço. O estado real prevalece. As cinco seções são do GOAL 001, não as seções de mesma numeração do GOAL 003. O caminho anterior era /home/meada/projetos/orbit, main/ded17d51, com alterações locais; não fazer checkout/reset para voltar a ele.

## Estratégia
- Trilha P01–P16: incorporar os 16 prompts do usuário sem trocar seu escopo (fonte literal em referencias/). Recuperar apenas lacunas. P01 primeiro; P15/P16 revisam resultados e blocos impedidos.
- Trilha G01–G35: preserva IDs, requisitos, contratos, critérios e objetivos da V2. Reforços nos pontos de consumo de KR/MCP, impacto, telemetria e diagramas; incluir 24 critérios R na matriz e regressão. Os oito diagramas GOAL 001 são mapeados aos diagramas evoluídos, não duplicados.
- Dependência forte só avança com validação. Dependência de revisão aceita parcial/bloqueado documentado e descendente impedido; não equivale a autorização de promoção, conclusão ou alteração insegura. Se P03/P12/P14 sem autorização real, preservar bloqueio e fazer somente aquilo autorizado. P15/P16 não forçam encerramento. P07 bloqueia G12, P02 bloqueia G15/G23, P08 bloqueia G21/G29. A revisão do GOAL 001 não paralisa funcionalidades independentes.
- Não inspeção visual manual em P; os Goals de UI G14/G28/G29/G31/G32 continuam com testes operacionais/visuais em DEV, conforme permitido.
- P16 consolida relatório GOAL_002_RELATORIO_CONSOLIDACAO_ARQUITETURAL.md; G35 escreve novos GOAL_004_V3_RELATORIO_TECNICO.md e GOAL_004_V3_RESUMO_EXECUTIVO.md (não sobrescrever GOAL_004_REPORT.md existente). Se parcial, handoff é relatório de pendências, não encerramento.

## Migração V2 → V3
1. Não excluir V2, seus checkpoints, commits, receipts ou trabalhos não commitados. Mapeamento 1:1 Gxx → Gxx. Pxx é novo na orquestração (retomada já conhecida pelo GOAL 001). 
2. Para cada tarefa já executada, comparar critérios, baseline atual, mudanças em inputs e consumidores, configuração, autorização, prova e revisão. Preferir matriz/catálogo/KR e hashes locais. Se tudo permanece aplicável, registrar reutilizado_validado com referência à prova anterior e hash do contrato V3; não executar implementação nem reprocessar relatórios extensos. Se parte mudou, reexecutar só testes afetados. Guardar fingerprint de inputs versionados e ref do checkpoint anterior em reused_from.
3. Nenhum checkpoint copiado automaticamente. Usar diretório Data Doc/GOAL_003_MODULAR_V3, com revision 2026-12-23, SHA256 real do arquivo Goal indicado pelo script show/next, input_fingerprint e lista de testes/evidências. Campo next é prioridade nominal, não despacho.
4. Quando entrada/contrato afetado tornar resultado obsoleto, arquivar checkpoint anterior e atualizar ledger; não apagar provas. Retomar ID por --retry. Revalidar somente dependentes impactados, com prova de não impacto para os demais. Script só ajuda com estrutura e dependências; não analisa repositório nem certifica provas.
5. Não é necessário enviar todos os logs ao ChatGPT: compartilhar relatório e arquivos de Data Doc/ atualizados por etapa, distinguindo planejado, implementado, validado e bloqueado.
