# V4 — correções primeiro; retomada direta e checagem obrigatória

Base GOAL 001 documentada em 22/12: 62/67 seções, cinco pendências (§§1,32,42,56,57), 22 etapas determinísticas reportadas, assistido parcial. Confirmar HEAD real, não forçar main/ded17d51. 
- B00 repara e confirma a integridade do pacote, skills visíveis, manifesto, schemas e roteamento. Se não aprovado, P01 não é elegível.
- P01–P16: escopo original da retomada preservado. P15/P16 podem consolidar parcial. Regras mais restritivas em P: sem push, ação externa com efeito, inspeção visual manual ou segredos. 
- G01–G35: escopo V2/V3 e todos os IDs preservados; dependências fortes específicas P07→G12, P02→G15/G23, P08→G21/G29. Conciliação global determinística e incremental; desenvolvimento de features independentes continua. Os oito diagramas originais e 22 passos são fontes de reuso.
- P16 mantém relatório GOAL_002_RELATORIO_CONSOLIDACAO_ARQUITETURAL.md; G35 usa GOAL_004_V4_RELATORIO_TECNICO.md e GOAL_004_V4_RESUMO_EXECUTIVO.md, sem sobrescrever relatórios anteriores.

## Migrar de V3
Não excluir pacote/checkpoints/evidências V1–V3. P/G IDs são 1:1; B00 é novo. Não transportar status ou hash antigo como V4 válido. Confirmar prova anterior por baseline, input, escopo, contrato e autorização; se atual, registrar reutilizado_validado com reused_from e referências de teste; caso contrário executar delta. Novo checkpoint V4 com revision 2026-12-23-v4, hash do arquivo V4, input_fingerprint, modelo/model_id/esforço/velocidade e verification. Conservar histórico. 
V3 exigia voltar a Luna High entre etapas; V4 inicializa Luna High, depois cada modelo atua diretamente no Goal autorizado. O despacho persistente é a fonte de continuidade, não memória da sessão. Aguardar operador escolher modelo/versão/esforço e despausar/continuar. Sem promessa de detecção automática. Se metadados disponíveis, verificar; caso contrário a confirmação do operador é atestado manual. 
Não copie V4 sobre V3 ou sobre código: use diretório separado ou nova extração. Skills passam de .agents/skills/ para skills/ (visível) e não precisam instalação. Preserve customizações do AGENTS.md; o arquivo atualizado no ZIP mantém as regras originais. B00 valida/prepara, não executa produto.
