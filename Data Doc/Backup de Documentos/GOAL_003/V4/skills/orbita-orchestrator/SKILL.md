---
name: orbita-orchestrator
description: "Despacho direto V4 por checkpoint, ticket, dependências e confirmação do operador."
---
# Orquestração V4
Inicializar com Luna High/Standard; depois usar o modelo exato de cada despacho. Na retomada ler apenas Principal, DESPACHO_ATUAL.json, Goal e evidências pertinentes. Executar dispatch.py resume após autorização; não afirmar detecção de modelo se o cliente não expõe a configuração. Executar um Goal por vez. Ao concluir escrever relatório/checkpoint com verification, rodar dispatch.py finish e parar. O script determina próximo elegível e gera roteiro de checagem. Se desvio, mudança de checkpoint ou modelo incorreto, parar. Nunca executar próximo automaticamente, nunca alterar modelo/autoridade por script. Reaproveitar evidência vigente, manter bloqueios e continuidade independente. Somente encerrar com provas atuais e relatório final.
