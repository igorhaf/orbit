# Identidade visual da Gastro Oceânica

A Gastro Oceânica reutiliza o shell, os formulários, modais, tabelas e demais componentes do Orbit. Sua composição prioriza leitura administrativa clara e uma identidade clínica própria, sem copiar marcas ou elementos proprietários de outras plataformas.

O tema claro usa verde-petróleo (`#176d70`), superfícies suaves (`#f5f8f6`) e foco em cobre (`#ad7347`). O tema escuro adapta a marca para `#2c7f82` e `#81d5d8` sobre a superfície `#1d2125`. Os tokens são escopados a `data-orbit-product="gastro-oceanica"`; componentes compartilhados os consomem sem criar uma biblioteca visual separada.

Contrastes calculados para as combinações principais: texto forte `9,41:1` no claro e `9,60:1` no escuro; rótulo branco sobre botão de marca `6,07:1` no claro e `4,70:1` no escuro; foco sobre superfície `3,69:1` no claro e `4,10:1` no escuro. O verificador mantém mínimos de `4,5:1` para texto/botão e `3:1` para o indicador de foco nessas combinações.

Os tokens semânticos e remapeamentos de controles Orbit são verificados por `scripts/verify-plugin-compatibility.mjs` para evitar regressões estruturais. Essa verificação não substitui avaliação de contraste percebido, responsividade ou homologação visual dos fluxos autenticados.
