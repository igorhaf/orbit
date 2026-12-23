# Implementation and validation

For work in an existing site, preserve its approved layout and components. Keep execution reports, prompts, internal research and validation evidence out of public pages. Validate real rendering and interactions before concluding a demand; a successful worker exit alone does not prove acceptance.

For supervised projects, configure `require_write_scope: true` in `.orbit/orbit.yaml` and give each demand an explicit `context.write_scope` of relative files through the execution configuration API. The executor checks the working tree, restores changes outside that list, and fails the run. This completion check supports project supervision; it does not replace operating system isolation or permission controls. Revalidate the actual files and browser results before updating checklists or accepting a run.

Configure `post_execution_checks` as arrays of executable and arguments, such as `[npm, run, check]`, for mandatory project validations. Both execution paths await these checks before reporting success; failure or timeout fails the run. These checks require `process.execute`. Keep validation scripts outside the allowed write scope of implementation demands. Text generation runs in read only mode and does not authorize source edits.

Keep the Orbit system responsive across mobile, tablet, and desktop viewports whenever implementing or changing user-facing features.

- Design layouts to adapt to narrow screens; avoid fixed widths and horizontal page overflow.
- Preserve usable navigation, forms, dialogs, tables, and primary actions on touch-sized screens.
- Check the affected flow at a narrow mobile width and a desktop width, and address any responsive regressions introduced by the change.
- Do not run Selenium inside Orbit or on this development host: the user withdrew authorization after a machine freeze. Do not automatically start another browser runner as a substitute. Validate with lint, TypeScript, unit tests and API reads sequentially; report browser validation as pending when it has not completed. Existing browser scripts are reference material and require a new explicit user authorization in a suitable environment before execution.
- Follow the repository's existing patterns and run relevant checks for the changed code.

Em projetos com escopo explícito e verificações obrigatórias, uma execução reprovada restaura também as alterações autorizadas da tentativa. Diretórios e caminhos por links simbólicos não são escopo de arquivos. As provas de navegador ficam privadas; testes não autorizam afrouxar os validadores.

Ao desenvolver plugins, primeiro procure capacidades compartilhadas e declare dependências reais em PluginDefinition.dependencies. Separe adaptadores de serviço de suas bases reutilizáveis (OAuth, cliente HTTP, executores), sem tornar obrigatória uma integração opcional. Desativar uma base suspende transitivamente dependentes, preserva seus estados desejados e seus dados; reativar não liga um dependente explicitamente desativado. Mostre estado efetivo, causa do bloqueio e dependentes afetados; publique mudanças autenticadas em tempo real. Valide também rotas, workers, webhooks e chamadas internas, além das actions do registry.
