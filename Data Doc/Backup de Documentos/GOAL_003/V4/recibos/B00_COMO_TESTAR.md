# B00 — Como testar ou checar
Estado declarado: validado
Relatório: Data Doc/GOAL_003_MODULAR_V4/B00_RELATORIO.md
Não confundir instruções de teste com execução observada. Usar apenas ambiente/escopo autorizado.

## 1. Integridade do pacote e skills visíveis
- Modo: cli
- Local/comando/rota: raiz V4: scripts/bootstrap.py
- Critérios: B01
- Pré-condições:
  - Executar na raiz onde roadmap/PACKAGE_FILES.json identifica o pacote V4.
  - Python 3 disponível; nenhuma instalação de skill necessária.

Passos:
1. Rodar python3 scripts/bootstrap.py check.
2. Conferir exit 0 e a contagem de 115 arquivos íntegros, incluindo skills visíveis.
3. Em fixture isolada, rodar python3 scripts/test_dispatch.py para conferir restauração apenas de arquivo ausente e preservação do divergente.

**Esperado:** Pacote sem ausências/divergências; fixture de restauração não sobrescreve arquivo divergente.
**Observado:** Bootstrap exit 0 com 115 arquivos íntegros; a suíte dispatch concluiu 9 testes OK e exibiu restauração/preservação no fixture temporário.
**Estado:** pass
**Evidência:** Saída observada nesta execução; scripts/test_dispatch.py, teste test_restore_only_missing.

## 2. Estrutura e testes determinísticos offline
- Modo: cli
- Local/comando/rota: raiz V4: scripts/roadmap.py e suítes scripts/test_roadmap.py / scripts/test_dispatch.py
- Critérios: B02, B03
- Pré-condições:
  - Python 3 disponível.
  - Working tree e banco do produto não são usados pelas fixtures de teste.

Passos:
1. Rodar python3 scripts/roadmap.py validate.
2. Rodar python3 scripts/test_roadmap.py.
3. Rodar python3 scripts/test_dispatch.py.
4. Conferir os códigos de saída e as contagens de testes.

**Esperado:** Validação estrutural exit 0 com 52 etapas/111 critérios; 11 testes de roadmap e 9 de dispatch aprovados.
**Observado:** Todos os comandos saíram com código 0; validação reportou 52/111, roadmap 11 testes OK e dispatch 9 testes OK. A fixture nova reproduziu status completo em ~0,03 s.
**Estado:** pass
**Evidência:** Saídas locais observadas; teste de status em scripts/test_roadmap.py; testes são fixtures determinísticas, não validação do produto.

## 3. Preservação de histórico e checkpoint V4
- Modo: document
- Local/comando/rota: Data Doc/GOAL_003_MODULAR_V4/ e Data Doc/PROGRESS.md
- Critérios: B03
- Pré-condições:
  - Manter os arquivos preexistentes e as alterações locais do working tree.
  - Não copiar checkpoints de versão anterior como status V4.

Passos:
1. Conferir B00_RELATORIO.md, B00_CHECKPOINT.json e este roteiro.
2. Conferir que Data Doc/PROGRESS.md recebeu somente uma entrada aditiva.
3. Executar dispatch.py finish apenas depois de gravar este checkpoint.

**Esperado:** Registro B00 completo; históricos anteriores preservados e finish calcula próximo despacho sem executar P01.
**Observado:** Nenhum diretório de checkpoints V1–V3 foi encontrado em Data Doc/; não houve cópia de estado. Checkpoint e relatório B00 atualizados após a correção. Finish validou B00 e gerou despacho/roteiro P01, sem executar P01.
**Estado:** pass
**Evidência:** Busca local por diretórios V1/V2/V3; checkpoint e relatório B00; saída de dispatch.py finish.
