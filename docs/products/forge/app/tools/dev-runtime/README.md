# Arquivo de diagnósticos do runtime de desenvolvimento

Este documento registra um experimento histórico de medição de memória e processos, executado em outubro/novembro de 2026. As medições que citavam contêineres e os alvos Docker descrevem somente aquele snapshot e não são comandos de operação atuais.

A plataforma agora opera com processos nativos no host. O serviço antigo de coleta e seus arquivos de resultados foram desativados/removidos; este arquivo permanece apenas como contexto histórico. Para operação atual, use [a arquitetura da instalação](../../../../../architecture/README-ARCHITECTURE.md) e as unidades `systemd --user` instaladas na máquina.
