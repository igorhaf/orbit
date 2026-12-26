// A única permissão aqui é a leitura da projeção local do commit documentado.
import {checkoutAtlas,currentSource,plannedTargets} from '../../tools/orbit/project-atlas.mjs';
import {viewsOf} from '../../tools/orbit/console-diagrams.mjs';
const [, , commit, key] = process.argv;
const snapshot = checkoutAtlas({
  revision: currentSource(commit), stage: 'dev', targets: plannedTargets(), key,
  authorize: (action, stage) => action === 'read' && stage === 'dev'
});
const views = viewsOf(snapshot).filter(view => /^oam-\d+$/.test(view.id));
const ids = new Set(views.flatMap(view => view.paths.flat()));
const nodes = snapshot.nodes.filter(node => ids.has(node.id) || node.id === 'feature_approval');
console.log(JSON.stringify({views, nodes}));
