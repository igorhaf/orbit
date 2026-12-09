# Gateway de inventário de ambientes

## Identidade de inventário entre runtimes

Após verificar `environments.read` do ator, Workspace consulta exclusivamente `GET /plugins` em loopback usando HMAC SHA-256 com `ORBIT_RUNTIME_INVENTORY_SECRET` configurado externamente em cada runtime. A audiência é `orbit-runtime-plugin-inventory:<orbitContextRuntime>`; método, caminho, timestamp e nonce UUID são assinados. A validade é de 30 segundos e o receptor rejeita repetição no processo, credenciais de usuário e simulação. Não encaminhar JWT ou cookie, seguir redirecionamentos ou registrar o segredo. Segredo ausente ou inválido mantém o inventário pendente; snapshots existentes continuam identificados como históricos. A rota autenticada por usuário permanece disponível.
