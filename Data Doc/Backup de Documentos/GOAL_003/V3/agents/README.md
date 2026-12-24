# Agentes e perfis

- Perfil de orquestração e perfis MD de execução: instruções para o modelo ativo no Goal; não representam threads paralelas.
- BAA, TSA, QAA e DSA são agentes funcionais do Workspace que retornam propostas estruturadas; implementar no catálogo/ARP apenas se não houver equivalente.
- catalogo_proposto.json é mapa inicial de papéis de desenvolvimento, não seed obrigatório. Biblioteca administrativa deverá mostrar capacidades/versões, tags, seleção manual e Auto selecionar com autorização.
- Os modelos nativos TOML opcionais ficam em codex_templates/.codex/agents, deliberadamente fora da pasta de configuração ativa. Não instalar ou spawnar automaticamente.
- Modelo/esforço pertencem ao roadmap/estratégia, não à identidade do agente.
