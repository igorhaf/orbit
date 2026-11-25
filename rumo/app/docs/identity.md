# Identidade visual do Rumo

O Rumo reutiliza o shell e os componentes Orbit, com uma composição voltada a quadros, listas e cartões. A identidade do produto usa coral e dourado para se distinguir do teal clínico da Gastro, uma tipografia de interface baseada nas fontes do sistema e cartões mais arredondados, com elevação discreta no hover.

Os tokens são escopados a `data-orbit-product="rumo"`; não alteram os outros runtimes. O tema escuro mantém a superfície Orbit existente e troca sombras claras por sombras escuras. Os estilos ficam em `apps/web/app/globals.css`.

Os tokens escopados mantêm a distinção em temas claro e escuro sem alterar componentes compartilhados. As razões calculadas de contraste são verificadas pelo `scripts/verify-plugin-compatibility.mjs`; inspeção em runtime ainda é necessária para avaliar hierarquia e comportamento responsivo em telas reais.
