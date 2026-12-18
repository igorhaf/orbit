import 'dotenv/config';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool, PoolClient } from 'pg';

type Card = { id: string; list_id: string; list_title: string; title: string; description: string; card_revision: number };
type Impact = { card_id: string; impact_revision: number; classification_source: string; content_hash: string };
type DomainRule = { components: string[]; plugins: string[]; review: boolean; rationale: string };
const environmentId = 'gastro-oceanica';
const boardId = '6f858652-d753-4819-88a6-f3165dc6e8ad';
const rules: Record<string, DomainRule> = {
  'Regras observadas · Conta e escopo · 4': { components: ['unidades', 'acessos'], plugins: ['gastro-units', 'gastro-clinic'], review: true, rationale: 'Lista agregada de conta e escopo; componentes e contratos são candidatos, sem evidência suficiente para fixar o dono de cada card.' },
  'Regras observadas · Agenda · 40': { components: ['agenda'], plugins: ['gastro-clinic'], review: false, rationale: 'A documentação de agenda e fila atribui os fluxos ao domínio gastro-clinic.' },
  'Regras observadas · Pessoas atendidas · 26': { components: ['cadastros'], plugins: ['gastro-clinic'], review: false, rationale: 'A documentação de cadastro, busca e cobertura atribui pessoas atendidas ao domínio gastro-clinic.' },
  'Regras observadas · Prontuário · 12': { components: ['prontuario'], plugins: ['gastro-clinic'], review: false, rationale: 'A documentação mantém prontuário e ciclo de atendimento sob gastro-clinic; Core fornece apenas capacidades compartilhadas.' },
  'Regras observadas · Financeiro · 31': { components: ['gestao-financeira'], plugins: ['gastro-finance'], review: false, rationale: 'A documentação de financeiro atribui a operação financeira ao plugin gastro-finance.' },
  'Regras observadas · Configurações · 21': { components: ['acessos', 'unidades'], plugins: ['gastro-clinic', 'gastro-units'], review: true, rationale: 'Lista ampla de configurações; a documentação não prova um único dono para cada item.' },
  'Regras observadas · Convênios e coberturas · 4': { components: ['cadastros'], plugins: ['gastro-clinic'], review: false, rationale: 'A documentação de cobertura e planos atribui a capacidade ao domínio gastro-clinic.' },
  'Regras observadas · Equipe · 3': { components: ['equipe'], plugins: ['gastro-clinic'], review: false, rationale: 'A documentação de gestão profissional atribui equipe e perfis ao domínio gastro-clinic.' },
  'Regras observadas · Relatórios · 7': { components: ['relatorios'], plugins: ['gastro-reports'], review: false, rationale: 'A documentação de relatórios atribui agregações autorizadas ao plugin gastro-reports.' },
  'Regras observadas · Estoque · 15': { components: ['estoque'], plugins: ['gastro-inventory'], review: false, rationale: 'A documentação de estoque atribui a operação ao plugin gastro-inventory.' },
  'Regras observadas · TISS · 14': { components: ['gestao-financeira'], plugins: [], review: true, rationale: 'TISS aparece como lacuna de integração; não existe plugin dono no contrato Forge.' },
  'Regras observadas · Satisfação · 3': { components: [], plugins: [], review: true, rationale: 'Não há plugin ou componente de produto comprovado para satisfação no inventário atual.' },
  'Regras observadas · Afya Pay · 1': { components: ['gestao-financeira'], plugins: [], review: true, rationale: 'Afya Pay é uma integração externa sem plugin Gastro ativo comprovado.' },
  'Regras observadas · Referências · 1': { components: ['prontuario'], plugins: [], review: true, rationale: 'A documentação não comprova o dono técnico das referências; revisão necessária.' },
  'Regras observadas · Profissionais · 7': { components: ['equipe'], plugins: ['gastro-clinic'], review: false, rationale: 'A documentação de gestão profissional atribui profissionais e perfis ao domínio gastro-clinic.' },
  'Regras observadas · Contatos · 2': { components: ['cadastros'], plugins: ['gastro-clinic'], review: false, rationale: 'A documentação de contatos auxiliares atribui cadastros e autorização ao domínio gastro-clinic.' },
  'Regras observadas · Modelos clínicos · 10': { components: ['modelos-documentais'], plugins: ['gastro-clinic'], review: false, rationale: 'A documentação atribui semântica e templates clínicos ao gastro-clinic; versionamento é uma capacidade compartilhada.' },
  'Regras observadas · Configuração profissional · 3': { components: ['equipe'], plugins: ['gastro-clinic'], review: false, rationale: 'A documentação de profissionais e perfis mantém essa configuração no domínio gastro-clinic.' },
  'Regras observadas · Conversas · 2': { components: ['comunicacao'], plugins: ['gastro-clinic'], review: false, rationale: 'A documentação atribui templates e rascunhos de comunicação ao domínio gastro-clinic.' },
  'Hipóteses e lacunas · 45 · não confirmadas': { components: [], plugins: [], review: true, rationale: 'Hipóteses não confirmadas não recebem proprietário técnico inferido.' },
  'Identidade e governança': { components: ['acessos', 'unidades'], plugins: [], review: true, rationale: 'A documentação não comprova um plugin Gastro proprietário para cada requisito de identidade e governança.' },
  'Cadastros administrativos': { components: ['cadastros'], plugins: ['gastro-clinic'], review: false, rationale: 'Cadastros administrativos pertencem ao domínio de cadastros gastro-clinic segundo o inventário de features.' },
  'Agenda e atendimento': { components: ['agenda', 'prontuario'], plugins: ['gastro-clinic'], review: false, rationale: 'Agenda e ciclo do atendimento são capacidades documentadas do gastro-clinic.' },
  'Administração e limites': { components: ['acessos'], plugins: ['gastro-clinic'], review: true, rationale: 'O escopo administrativo agregado precisa de revisão para distinguir limites de domínio e controle de acesso.' },
};
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const contractPath = resolve(__dirname, '../../../../../forge/app/apps/api/src/product-contracts/gastro-domain-contracts.json');
const contract = JSON.parse(readFileSync(contractPath, 'utf8')) as { plugins: Array<{ id: string; name: string; version: string; parentPlugin: string | null; dependencies: string[] }> };
const contractById = new Map(contract.plugins.map(plugin => [plugin.id, plugin]));

export function planGastroImpacts(cards: Card[], existing: Impact[]) {
  const orderedCards = [...cards].sort((a, b) => a.id.localeCompare(b.id));
  const orderedImpacts = [...existing].sort((a, b) => a.card_id.localeCompare(b.card_id));
  const unknownLists = [...new Set(orderedCards.map(card => card.list_title).filter(title => !rules[title]))];
  if (unknownLists.length) throw new Error(`Listas Gastro sem regra de conciliação: ${unknownLists.join(', ')}`);
  const impactByCard = new Map(orderedImpacts.map(row => [row.card_id, row]));
  const items = orderedCards.flatMap(card => {
    if (impactByCard.has(card.id)) return [];
    const rule = rules[card.list_title];
    const plugins = rule.plugins.map(id => {
      const plugin = contractById.get(id);
      if (!plugin) throw new Error(`Plugin sem contrato Forge: ${id}`);
      return plugin;
    });
    const versions = Object.fromEntries(plugins.map(plugin => [plugin.id, plugin.version]));
    const metadata = Object.fromEntries(plugins.map(plugin => [plugin.id, { name: plugin.name, parentPlugin: plugin.parentPlugin, compatibilityOnly: true, productRuntime: environmentId, dependencies: plugin.dependencies }]));
    const sourceHash = hash([environmentId, boardId, card.id, card.list_id, card.list_title, card.card_revision, card.title, card.description]);
    return [{
      card_id: card.id,
      component_ids: rule.components,
      core_affected: false,
      core_version: null,
      plugin_ids: rule.plugins,
      plugin_versions: versions,
      plugin_metadata: metadata,
      rationale: rule.rationale,
      review_required: rule.review,
      provenance: { method: 'gastro-list-contract-v1', environment_id: environmentId, board_id: boardId, list_id: card.list_id, list_title: card.list_title, source_hash: sourceHash, evidence: 'docs/products/gastro-oceanica/app/docs/plugins/GASTRO-REVERSE-ENGINEERING.md', forge_contract: 'forge/app/apps/api/src/product-contracts/gastro-domain-contracts.json', core_reference: 'Core is a clean base; domain rules remain Gastro-owned.' },
    }];
  });
  return { planHash: hash({ environmentId, boardId, cards: orderedCards, impacts: orderedImpacts }), counts: { cards: orderedCards.length, existingImpacts: orderedImpacts.length, toCreate: items.length, reviewRequired: items.filter(item => item.review_required).length }, items };
}

async function readPlan(client: Pick<PoolClient, 'query'>) {
  const board = await client.query<{ id: string; project: string; title: string }>(`SELECT b.id::text,pe.id AS project,b.title FROM boards b JOIN project_environments pe ON pe.id=b.project_environment_id WHERE b.id=$1`, [boardId]);
  if (board.rows.length !== 1 || board.rows[0].project !== environmentId) throw new Error('Quadro Gastro não encontrado no projeto esperado.');
  const cards = await client.query<Card>(`SELECT c.id::text,c.list_id::text,l.title AS list_title,c.title,c.description,c.card_revision FROM cards c JOIN lists l ON l.id=c.list_id WHERE l.board_id=$1 ORDER BY c.id`, [boardId]);
  const impacts = await client.query<Impact>(`SELECT i.card_id::text,i.impact_revision,i.classification_source,r.content_hash FROM card_change_impacts i JOIN cards c ON c.id=i.card_id JOIN lists l ON l.id=c.list_id LEFT JOIN card_change_impact_revisions r ON r.card_id=i.card_id AND r.revision=i.impact_revision WHERE l.board_id=$1 ORDER BY i.card_id`, [boardId]);
  return { plan: planGastroImpacts(cards.rows, impacts.rows) };
}

async function apply(client: PoolClient, expected: string) {
  if (!/^[a-f0-9]{64}$/.test(expected)) throw new Error('Hash esperado inválido.');
  await client.query("SELECT pg_advisory_lock(hashtext('orbit-gastro-impact-backfill-v1'))");
  try {
    await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
    try {
      await client.query('LOCK TABLE boards, lists, cards, card_change_impacts IN SHARE ROW EXCLUSIVE MODE');
      const { plan } = await readPlan(client);
      if (plan.planHash !== expected) throw new Error('Quadro ou impactos mudaram após a prévia; nenhuma alteração foi gravada.');
      for (const item of plan.items) await client.query(`INSERT INTO card_change_impacts(card_id,component_ids,core_affected,core_version,plugin_ids,plugin_versions,plugin_metadata,classification_source,rationale,confidence,updated_by,provenance,review_required) VALUES($1,$2,false,NULL,$3,$4::jsonb,$5::jsonb,'deterministic',$6,NULL,NULL,$7::jsonb,$8) ON CONFLICT(card_id) DO NOTHING`, [item.card_id,item.component_ids,item.plugin_ids,JSON.stringify(item.plugin_versions),JSON.stringify(item.plugin_metadata),item.rationale,JSON.stringify(item.provenance),item.review_required]);
      await client.query('COMMIT');
      return { inserted: plan.items.length, counts: plan.counts };
    } catch (error) { await client.query('ROLLBACK'); throw error; }
  } finally { await client.query("SELECT pg_advisory_unlock(hashtext('orbit-gastro-impact-backfill-v1'))"); }
}

async function main() {
  const args = process.argv.slice(2), applyMode = args[0] === '--apply';
  if (!(args.length === 1 && args[0] === '--dry-run' || applyMode && args.length === 3 && args[1] === '--expected-plan-hash')) throw new Error('Uso: --dry-run | --apply --expected-plan-hash <sha256>');
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL obrigatório.');
  const parsed = new URL(url);
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol) || !['localhost','127.0.0.1','[::1]'].includes(parsed.hostname) || parsed.pathname !== '/orbit_native_prod' || parsed.search !== '') throw new Error('DATABASE_URL precisa ser o Workspace local orbit_native_prod.');
  const pool = new Pool({ connectionString: url }), client = await pool.connect();
  try {
    const identity = await client.query('SELECT current_database() AS database,current_user AS username');
    if (identity.rows[0]?.database !== 'orbit_native_prod' || identity.rows[0]?.username !== 'orbit_prod_app') throw new Error('Identidade do banco Workspace inválida.');
    if (applyMode) console.log(JSON.stringify(await apply(client,args[2])));
    else {
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      try { const result = await readPlan(client); await client.query('COMMIT'); console.log(JSON.stringify({ planHash: result.plan.planHash, counts: result.plan.counts })); }
      catch (error) { await client.query('ROLLBACK'); throw error; }
    }
  } finally { client.release(); await pool.end(); }
}
if (require.main === module) main().catch(error => { console.error((error as Error).message); process.exitCode = 1; });
