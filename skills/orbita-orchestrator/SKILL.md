---
name: orbita-orchestrator
description: "Despacho direto consolidado por checkpoint, ticket, dependências e confirmação do operador."
---
# Orquestração consolidado
Usar o modelo exato de cada despacho. Na retomada ler apenas Principal, DESPACHO_ATUAL.json, Goal e evidências pertinentes. Executar dispatch.py resume após autorização; não afirmar detecção de modelo se o cliente não expõe a configuração. Executar um Goal por vez. Ao concluir escrever relatório/checkpoint com verification, rodar dispatch.py finish e parar. O script determina próximo elegível e gera roteiro de checagem. Se desvio, mudança de checkpoint ou modelo incorreto, parar. Nunca executar próximo automaticamente, nunca alterar modelo/autoridade por script. Reaproveitar evidência vigente, manter bloqueios e continuidade independente. Somente encerrar com provas atuais e relatório final.


O fechamento Git autorizado segue o Principal após finish. A prioridade inicial é P07 com P05 validado e revisão de P06 parcial pelo inventário reconstruído. R10 permanece em aberto.
