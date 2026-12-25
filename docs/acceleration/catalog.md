# Catálogo e impacto de alterações

O catálogo é reconstruído a partir dos fontes dos runtimes declarados em `orbit.workspace.json`. Ele usa o parser TypeScript já instalado no projeto, sem importar ou executar módulos da aplicação e sem exigir serviço, banco ou acesso externo.

```sh
node tools/orbit/cli.mjs catalog
node tools/orbit/cli.mjs catalog --runtime suinda
node tools/orbit/cli.mjs impact --files forge/app/apps/api/src/plugins/contract.ts
node tools/orbit/cli.mjs impact --base HEAD~1
```

`catalog` retorna os runtimes, versões do core e plugins descobertos, com caminhos e linhas de origem, versões, dependências, pai, capacidades, permissões declaradas, ações, eventos e contribuições. `registered` indica que existe uma chamada de registro no fonte; não informa instalação ou ativação efetiva guardada no banco. Registros dentro de condições de produto aparecem como capacidades disponíveis no código. Definições declaradas ainda sem registro também aparecem.

A leitura estática reconhece objetos, constantes importadas, factories, parâmetros de classes de injeção, campos declarados, spreads, templates, helpers e arrays de plugins. Nenhum construtor, provider ou handler é executado. Uma factory não resolvida na chamada de registro ou uma dependência não resolvida gera diagnóstico; o catálogo não assume que um serviço externo esteja disponível.

Os diagnósticos cobrem IDs duplicados, dependências ausentes, ciclos, pai sem dependência explícita, versões inválidas, incompatibilidade com a versão/API do core, duplicação de capacidades/ações/eventos e divergência de contratos declarativos entre runtimes que contêm o mesmo plugin. As regras de validação executáveis e os estados no banco precisam das verificações de integração existentes. A comparação estática não prova equivalência dos handlers.

`impact` analisa arquivos fornecidos ou combina alterações staged, unstaged e arquivos não rastreados que o Git não ignora. `--base` acrescenta a diferença entre aquele commit e `HEAD`. Os caminhos nunca podem sair da raiz do repositório.

A análise segue importações estáticas, exports, imports dinâmicos literais, `require` literal e dependências entre plugins. Os mapeamentos `sharedPackages[].files` propagam mudanças na fonte compartilhada para as projeções de todos os consumidores. Uma alteração não mapeada dentro de um pacote, como seu manifesto, alcança todos os módulos projetados desse pacote. Mudanças em ferramentas selecionam os testes das ferramentas. Caminhos compartilhados desconhecidos e configuração estrutural acionam cobertura conservadora em todos os runtimes.

A saída lista arquivos, plugins e runtimes afetados e recomenda comandos existentes com justificativas. Os comandos são arrays de argumentos e não são executados pela análise. Typechecks usam a instalação local de TypeScript, sem download implícito. Testes unitários que importam código afetado são selecionados; testes que dependem de banco ou navegador ficam para a integração correspondente. Um marco amplia a cobertura funcional conforme as regras do projeto. `context.write_scope`, verificações obrigatórias do cartão e restrições de ciclo de vida permanecem aplicáveis.

Exemplos de decisão:

| Alteração | Cobertura recomendada |
| --- | --- |
| Fonte de contrato compartilhado | Projeções, consumidores transitivos, contratos e testes relacionados nos runtimes |
| Implementação de plugin base | Plugin base, dependentes declarados e testes que importam os consumidores |
| Arquivo exclusivo de Suindá | Consumidores e verificações de Suindá |
| Ferramenta do CLI | Testes das ferramentas e contrato de compatibilidade |
| Configuração compartilhada desconhecida | Verificações conservadoras dos seis runtimes |

O catálogo processa um runtime por vez e guarda apenas metadados JSON em `.orbit/cache/catalog`. Cada entrada depende do hash da ferramenta, de todos os fontes API, da versão do core e dos módulos importados fora desse conjunto; qualquer mudança nessas entradas invalida o resultado. Uma entrada corrompida ou um diretório de cache indisponível provoca reconstrução. O grafo de imports usa a pré-análise de tokens do TypeScript sem reter árvores sintáticas dos aplicativos. Diretórios de builds `.next*` são ignorados. Mudanças apenas em ferramentas/documentação usam um caminho direto que dispensa análise das aplicações. Cache de comandos e evidências pertence ao executor de verificações e também deve usar hashes das entradas.

API para outras ferramentas:

```js
import { catalogRuntime, buildCatalog, analyzeImpact, execute } from './tools/orbit/catalog.mjs';
const catalog = catalogRuntime(root, { id: 'dev', app: 'forge/app' });
const all = buildCatalog(root, config);
const impact = analyzeImpact(root, config, changedPaths);
const result = await execute('catalog', ['--runtime', 'dev'], { root, config });
```

## Revisão de impacto na verificação e na integração

Para comparar a mesma mudança, informe os mesmos caminhos e a mesma base Git a partir da raiz. Os comandos de inspeção e planejamento abaixo trabalham sobre o checkout atual.

```sh
node tools/orbit/cli.mjs impact --files tools/orbit/verify.mjs --base HEAD
node tools/orbit/cli.mjs pce inspect --files tools/orbit/verify.mjs --base HEAD
node tools/orbit/cli.mjs dsr inspect --files tools/orbit/verify.mjs --base HEAD
node tools/orbit/cli.mjs check --files tools/orbit/verify.mjs --base HEAD
```

Compare `impactDigest` nos quatro resultados, em `knowledgeImpact.impactDigest` do OKE e em `impact.impactDigest` do recibo de integração. O SHA-256 identifica a base Git e o resultado determinístico da análise, incluindo análise estrutural, dependências, projeções, seleção de testes, comandos e módulos computados. O histórico de conhecimento tem revisões próprias. Confira também o estado de disponibilidade do inventário e a validade dos registros. A DSR usa os arquivos explícitos para inspeção e só concilia como requisitos de conhecimento os registros selecionados pela especificação.

O comando `check` planeja. A execução com `--run` vincula a revisão à chave do cache e ao arquivo de evidência. Para integrar, gere o relatório sobre HEAD e a lista exata de arquivos do candidato, importe o resultado com `delivery import-check`, registre a revisão funcional e execute `integration inspect` no mesmo escopo. A promoção inclui a verificação do marco e da especificação aprovada. Recibos antigos continuam consultáveis. Para usar um plano anterior à introdução de `impactDigest` no Gate, gere nova verificação e revise a entrega.

O Gate solicita revisão quando a análise estrutural é incompleta, há destinos relativos ambíguos ou pendentes de resolução, ou uma carga computada sem destino configurado afeta o candidato. A contagem considera todos os locais antes do recorte de 100 exemplos. Corrija a origem da ambiguidade ou registre os candidatos de módulo no contrato suportado e gere nova evidência. O Gate também verifica o escopo dos arquivos, o índice, a atualidade das fontes e os demais critérios de promoção.

## Extensão de propriedade do produto

Registre o plugin no produto. Para declarar a interface sem executar o conector durante a análise, publique um JSON em `<app>/apps/api/src/product-contracts/<id>-domain-contracts.json`. O catálogo lê arquivos regulares diretamente nessa pasta, por ordem de nome. O inventário e o cache acompanham o manifesto. O formato 1 identifica o produto em `sourceRuntime` e exige `ownership=product` e `execution=not-installed-in-forge`. O campo `source` é o caminho físico da definição relativo à raiz do repositório. A comparação global confere o registro físico, a origem, a versão, o plugin pai e as dependências. A declaração histórica do Forge é obrigatória e segue o mesmo formato. Cada identidade tem um único declarante.

Um exemplo executável com perfil gerado, manifesto, registro, invalidação e rollback está em `tools/orbit/catalog.test.mjs` no caso N08. Para novos produtos, use o perfil proprietário. Para remoção, retire o manifesto e a extensão do produto juntos e verifique o catálogo global com `node scripts/verify-plugin-compatibility.mjs`. Uma seleção de runtime único cobre apenas a parte visível nessa seleção.

## Revisão da localização de código

No delta de Core ou Forge contra uma base Git, leia `structural.boundary.proposals` e `blockers` no impacto. O digest inclui o destino proposto, ciclos e razões. PCE usa o mesmo recibo e o DSR bloqueia a conciliação que recebeu esse impacto. A verificação interrompe o plano antes de iniciar os comandos se a fronteira estiver bloqueada. Depois de mover uma regra ao produto ou extrair uma porta, inspecione de novo os arquivos alterados. O estado `review` ainda exige as provas de valor, compatibilidade, testes e revisão do Integration Gate. Para reproduzir a recusa e a recuperação, rode `node --test --test-concurrency=1 --test-name-pattern=N09 tools/orbit/architecture-value.test.mjs` em DEV. A prova usa Git temporário.
