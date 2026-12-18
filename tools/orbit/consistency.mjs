import { analyzeImpact } from './catalog.mjs';
import { execute as knowledge } from './knowledge.mjs';
import { consistencyReport } from './knowledge-impact.mjs';
export {consistencyReport,knowledgeImpactReceipt,observeKnowledgeImpact} from './knowledge-impact.mjs';

const identity=({runtime,key})=>`${runtime}/${key}`;

export async function observeConsistency(context, { files, reference = 'HEAD', targets = [], impact } = {}) {
  const { records } = await knowledge('knowledge', ['records', '--runtime', 'shared', '--all'], context);
  if (impact) return consistencyReport(records, impact, targets);
  const expected = new Set(targets.map(identity));
  const changed = files ?? records.filter(item => expected.has(identity(item.record)))
    .flatMap(item => item.sourceObservations.filter(source => source.status === 'changed').map(source => source.path));
  const analysis = changed.length ? analyzeImpact(context.root, context.config, [...new Set(changed)], { reference }) : null;
  return consistencyReport(records, analysis, targets);
}

export async function execute(command, args, context) {
  if (command !== 'pce' || args[0] !== 'inspect') throw new Error('Use pce inspect --files path,... [--base ref].');
  let files, reference = 'HEAD';
  for (let index = 1; index < args.length; index++) {
    const option = args[index], value = args[++index];
    if (!value || value.startsWith('--')) throw new Error(`${option} requires a value.`);
    if (option === '--files') files = value.split(',').filter(Boolean);
    else if (option === '--base') reference = value;
    else throw new Error(`Unknown PCE option: ${option}`);
  }
  if (!files?.length) throw new Error('Select the source files to inspect with --files.');
  return observeConsistency(context, { files, reference });
}
