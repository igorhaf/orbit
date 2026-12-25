import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const gitId = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
function utc(value) {
  if (typeof value!=='string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)) return false;
  const normalized = value.includes('.') ? value : value.replace('Z','.000Z');
  return Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === normalized;
}

function git(cwd, ...args) {
  return execFileSync('git', ['--no-optional-locks', '-C', cwd, ...args], {
    encoding: 'utf8', stdio: ['ignore','pipe','pipe'], timeout: 8000,
    env: { ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))),
      GIT_NO_LAZY_FETCH: '1', GIT_NO_REPLACE_OBJECTS: '1', GIT_TERMINAL_PROMPT: '0' },
  }).trimEnd();
}

// Read the dedicated Git candidates from G02. Never traverse a deployment root.
export function inspectCandidates(root, directory, targets) {
  const base = resolve(root, directory);
  if (dirname(base) !== dirname(root) || !/^orbit-g02-[a-zA-Z0-9_-]+$/.test(basename(base))) {
    throw new Error('Diretório de candidato G02 inválido.');
  }
  const observations = {};
  if (!existsSync(base)) return observations;
  const stat = statSync(base);
  if (realpathSync(base) !== base || !stat.isDirectory() || stat.uid !== process.getuid() || (stat.mode & 0o077))
    throw new Error('O candidato deve ser um diretório privado do operador.');
  for (const repository of new Set(targets.map(t => t.repository))) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(repository)) throw new Error('Identidade Git inválida.');
    const repo = join(base, repository+'.git');
    if (!existsSync(repo)) continue;
    if (realpathSync(repo) !== repo || !statSync(repo).isDirectory()) throw new Error('Candidato Git inválido.');
    // Pinned receipts never select repositories, Git options or arbitrary host paths.
    const command = (...args) => git(repo, '--git-dir=.', ...args);
    if (command('rev-parse','--is-bare-repository') !== 'true') throw new Error('Origem candidata não é bare.');
    const refs = new Map(command('for-each-ref','--format=%(refname) %(objectname)','refs/heads')
      .split('\n').map(line => line.split(' ')));
    const worktrees = command('worktree','list','--porcelain').split('\n\n').map(block =>
      Object.fromEntries(block.split('\n').map(line => [line.split(' ')[0], line.slice(line.indexOf(' ')+1)])));
    for (const target of targets.filter(t => t.repository === repository)) {
      const branch = 'refs/heads/'+target.branch;
      const revision = refs.get(branch);
      if (!revision || !gitId.test(revision)) continue;
      const tree = command('rev-parse','--verify',revision+'^{tree}');
      const dir = join(base, 'trees', target.id);
      const record = worktrees.find(w => w.branch === branch && w.worktree === dir && w.HEAD === revision);
      const result = { revision, tree, localCheckout:null, source: repository+'.git/'+branch };
      if (record && existsSync(dir) && realpathSync(dir) === dir) {
        const common = git(dir, 'rev-parse','--path-format=absolute','--git-common-dir');
        if (realpathSync(common) === repo && git(dir,'rev-parse','HEAD') === revision &&
            git(dir,'symbolic-ref','HEAD') === branch && git(dir,'rev-parse','--show-toplevel') === dir)
          result.localCheckout = { path: 'trees/'+target.id, revision, scope:'candidate-worktree-head' };
      }
      observations[target.id] = result;
    }
  }
  return observations;
}

const requiredProof = {
  registry: ['Workspace / G11', 'Workspace Environment Registry ou CONTROL aprovado', 'identidade física e vínculo de registro atestados no ambiente'],
  mount: ['Operações / G11', 'PSR e OAM, recibo de montagem', 'identidade física, repositório e revisão montada conferidos'],
  deployment: ['Release / G12', 'GRG e OAM, recibo da implantação', 'commit, versão, digest do artefato e vínculo de ambiente conferidos'],
  operation: ['OAM / G29', 'PSR e OAM, telemetria autorizada', 'estado e horário observados no escopo da mesma identidade'],
};
const revision = value => typeof value === 'string' && gitId.test(value);
const identifier = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(value);
const valid = {
  registry: identifier,
  mount: revision,
  deployment: value => exact(value, ['revision','tag','artifactSha256']) && revision(value.revision)
    && identifier(value.tag) && typeof value.artifactSha256 === 'string' && /^[a-f0-9]{64}$/.test(value.artifactSha256),
  operation: value => ['running','stopped','degraded'].includes(value),
};
function exact(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));
}

// Only operator-approved, redacted, point-in-time exports. A pin checks transfer integrity,
// not issuer authority. Never use the export as a credential or deployment authorization.
export function readObservations(path, pin, targets, cut) {
  if (path===undefined && pin===undefined) return new Map();
  if (!path || typeof pin !== 'string' || !/^[a-f0-9]{64}$/.test(pin)) throw new Error('Informe export e SHA-256 autorizado juntos.');
  const meta = statSync(path);
  if (!meta.isFile() || meta.size > 1024*1024 || realpathSync(path) !== resolve(path))
    throw new Error('Export precisa ser arquivo regular local de até 1 MiB.');
  const bytes = readFileSync(path);
  if (sha(bytes) !== pin) throw new Error('SHA-256 do export divergente.');
  let data;
  try { data = JSON.parse(bytes); } catch { throw new Error('JSON do export inválido.'); }
  if (!exact(data,['schema','asOf','records']) || data.schema !== 'orbit.inventory-observations/1'
      || !utc(data.asOf) || (cut && Date.parse(data.asOf)>Date.parse(cut))
      || !Array.isArray(data.records) || data.records.length>targets.length) throw new Error('Contrato de export inválido.');
  const index = new Map();
  for (const row of data.records) {
    const target = targets.find(t => t.id === row?.target);
    if (!target || !exact(row,['target','repository','stage','observedAt','source','identity','facts'])
        || target.repository !== row.repository || row.stage !== target.stage || index.has(target.id)
        || !['oam','psr','control'].includes(row.source) || !identifier(row.identity) || !utc(row.observedAt)
        || Date.parse(row.observedAt) > Date.parse(data.asOf) || !row.facts || typeof row.facts !== 'object'
        || (target.kind==='validation' && Object.keys(row.facts).some(field=>!['registry','mount'].includes(field)))
        || !Object.keys(row.facts).length || !Object.entries(row.facts).every(([key,value])=>
          Object.hasOwn(valid,key) && valid[key](value)
          && (target.kind!=='validation' || ['registry','mount'].includes(key))))
      throw new Error('Observação sem vínculo único, escopo, horário ou contrato válido.');
    index.set(target.id, {...row,exportSha256:pin,asOf:data.asOf});
  }
  return index;
}

export function operationalFacts(target, row, provenance) {
  const facts = {}, pending = [];
  const fields = target.kind === 'validation' ? ['registry','mount'] : Object.keys(requiredProof);
  for (const key of fields) {
    const [owner,source,retry] = requiredProof[key];
    const value = row?.facts[key];
    if (value !== undefined) {
      facts[key] = { state:'reported', value, source:row.source, identity:row.identity, scope:target.id,
        asOf:row.asOf, observedAt:row.observedAt, exportSha256:row.exportSha256, sha256:sha(JSON.stringify(row)), confidence:'operator-supplied' };
    } else {
      facts[key] = { state:'unknown', value:null, owner, source, revision:provenance.revision,
        scope:target.id, observedAt:null, checkedAt:provenance.checkedAt, retry, confidence:'unknown' };
      pending.push(key);
    }
  }
  return { facts, pending, operationalAuthority:false, promotionReady:false };
}
