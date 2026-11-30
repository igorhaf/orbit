import { definePlugin } from '../sdk';

export const annotationsPlugin = definePlugin({
  id: "annotations", name: "Anotações", version: '1.0.0', scope: 'account',
  coreCompatibility: {"minVersion":"1.0.0","maxExclusive":"2.0.0","pluginApiVersion":1},
  description: 'Extensão nominal de Cadernos na Gastro Oceânica. Mantém as permissões, rotas e dados do plugin pai.',
  parentPlugin: "notebooks",
  dependencies: ["notebooks"],
});
