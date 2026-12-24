// Convert the 17 JSONL observations from GOAL_001_PROJECT_TOKEN_EVIDENCE
// into an input for "orbit metrics efficiency". Never read prompt contents.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';

const expected = ['rumo/document', ...['forge', 'workspace', 'products/rumo', 'products/gastro-oceanica']
  .flatMap(product => ['main.ts', 'db.ts', 'calendar/types.ts', 'calendar/calendar.service.ts']
    .map(file => product + '/app/apps/api/src/' + file))];

export function projectScenarios(pairs, evidence) {
  const pending = new Set(expected);
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
  let before = 0, after = 0, expanded = 0, truncated = 0;
  for (const pair of pairs) {
    if (!pending.delete(pair.path) || !count(pair.before) || !pair.before || !count(pair.after) ||
        !hash(pair.beforeHash) || !hash(pair.afterHash)) throw Error('Amostra inválida ou repetida');
    if (pair.path !== 'rumo/document') {
      if (!hash(pair.fingerprint) || !count(pair.incoming) || !count(pair.outgoing) ||
          pair.includedIncoming !== Math.min(20, pair.incoming) ||
          pair.includedOutgoing !== Math.min(20, pair.outgoing)) throw Error('Recorte inconsistente');
      if (pair.incoming > 20 || pair.outgoing > 20) {
        truncated++;
        expanded += pair.before;
      }
    }
    before += pair.before;
    after += pair.after;
  }
  if (pending.size || !count(before) || !count(after + expanded)) throw Error('Coleta incompleta ou fora do limite');
  // Charge a second full read only for truncated dependency responses.
  const scenario = (percent, overheadPercent, suffix, detail) => ({
    id: 'project-' + percent + '-' + suffix,
    scope: percent + '% do consumo original elegível. ' + detail,
    shares: [{ measurement: 'context-17', percent }],
    overheadPercent
  });
  return {
    schemaVersion: 1,
    measurements: [{ id: 'context-17', scope: '17 pares de contexto local com o200k_base',
      unit: 'tokens', basis: 'observed-count', before, after, evidence: [evidence] }],
    tokenScenarios: [
      ...[30, 40, 50].flatMap(percent => [0, 5].map(extra =>
        scenario(percent, extra, 'extra-' + extra, 'Consumo adicional de ' + extra + '% do total original.'))),
      ...[25, 50, 100].map(rate => scenario(40, 40 * (expanded / before) * rate / 100,
        'expand-' + rate, 'Probabilidade de ' + rate + '% de reler integralmente cada um dos ' +
          truncated + ' recortes truncados. Sem outras despesas.'))
    ]
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values: { evidence } } = parseArgs({ options: { evidence: { type: 'string' } } });
  if (!evidence) throw Error('Informe --evidence com o caminho da coleta JSONL no projeto');
  const pairs = readFileSync(evidence, 'utf8').trim().split(/\r?\n/).map(line => JSON.parse(line));
  console.log(JSON.stringify(projectScenarios(pairs, evidence), null, 2));
}
