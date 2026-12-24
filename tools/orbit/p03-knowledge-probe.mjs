// Isolated, sequential P03 diagnostic. No provider, database or live Card.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {loadWorkspaceConfig} from './workspace-config.mjs'
import {runtimeEnvironment} from './plugin-state.mjs'
const root = fileURLToPath(new URL('../../', import.meta.url))
const load = name => {
  const path = 'apps/api/dist/execution/' + name + '.js'
  const copies = ['workspace','forge'].map(host => root + host + '/app/' + path)
  const digests = copies.map(file => createHash('sha256').update(readFileSync(file)).digest('hex'))
  assert.equal(digests[0], digests[1], 'Builds divergentes para ' + name)
  return createRequire(import.meta.url)(copies[0])
}
const {ProjectRegistry} = load('project-registry')
const security = load('security')
const {knowledgeRecordAccess} = load('knowledge-record-host')
const {knowledgeRuntime} = load('knowledge-runtime')
const {defaultContextCompilerPolicy,compileContext,compilationMetadata} = load('context-compiler')
const {createContextManifest,hashContextText} = load('context-manifest')
const knowledgeHost = load('knowledge-host')
const {prepareProjectKnowledge} = knowledgeHost
const {defaultKnowledgeRetrievalPolicy} = load('knowledge-retrieval')
const {contextBridgePolicyFromHost} = load('context-bridge-host')
const {createKnowledgeBridgeCallback} = load('knowledge-bridge')
const {planTokenBudget} = load('token-budget')

const timeout = Number(process.env.ORBIT_CONTEXT_BRIDGE_REQUEST_TIMEOUT_MS)
const simulatedDelay = Number(process.env.P03_AUTH_DELAY_MS ?? 0)
assert(Number.isSafeInteger(simulatedDelay) && simulatedDelay >= 0 && simulatedDelay <= 100)
assert(Number.isSafeInteger(timeout) && timeout > 0 && timeout <= 30000)
const db = {one: async () => ({id:'project',name:'Fixture',local_path:root})}
const projects = new ProjectRegistry(db,undefined,knowledgeRecordAccess,security)
const project = await projects.get('project','actor')
const plan = (stage,input) => planTokenBudget(project.config.token_budget,input,1000,undefined,stage)
const limit = plan('review-code',1000).limits.total
assert(Number.isSafeInteger(limit) && limit > 0, 'Revisão sem orçamento finito')
assert.throws(() => plan('review-code',limit), /excede/)
assert.equal(plan('analyze',1000).limits.total,null)
if (process.argv.includes('--check-hosts')) {
  const hosts = loadWorkspaceConfig(root).runtimes.filter(item=>['dev','prod'].includes(item.id))
  assert.deepEqual(hosts.map(item=>item.id).sort(),['dev','prod'])
  const configured = hosts.map(host=>{
    const env = runtimeEnvironment(root,host)
    return {host:host.id,timeout:Number(env.ORBIT_CONTEXT_BRIDGE_REQUEST_TIMEOUT_MS ?? 2000)}
  })
  console.log(JSON.stringify({limit,configured,expected:timeout}))
  if (configured.some(host=>host.timeout!==timeout)) process.exitCode=2
  process.exit(process.exitCode ?? 0)
}
const identity = {...projects.contextSource(project,'actor',{workspaceId:'workspace'},{
  id:'none',type:'reference',origin:'test',resourceId:'none',version:'1',contentHash:hashContextText('x'),
  availability:'available',required:false,selectionReason:'fixture',dependencies:[],trust:'documental'
}).scope,queue:'card_runs',runId:'run',cardId:'card',cardRevision:1,executor:'fixture',executionType:'card_execution'}
const compiler = defaultContextCompilerPolicy()
const permissions = ['filesystem.read']
const retrieval = await prepareProjectKnowledge({
  redactText:security.redactContext,knowledgeRuntime,projects,project,user:'actor',scope:identity,permissions,
  compilerPolicy:compiler,policy:defaultKnowledgeRetrievalPolicy(),
  card:{id:'card',title:'Bridge',description:'Bridge',card_revision:1}
})
const compiled = compileContext({identity,sources:retrieval.sources,blocks:retrieval.blocks,policy:compiler})
assert.equal(compiled.status,'ready')
const knowledge = retrieval.metadata
const compilation = compilationMetadata(compiled)
const bridge = contextBridgePolicyFromHost(compilation,process.env,knowledge)
assert.equal(bridge.limits.requestTimeoutMs,timeout)
const manifest = createContextManifest({identity,sources:retrieval.sources,
  configuration:{contextCompilation:compilation,knowledgeRetrieval:knowledge,contextBridge:JSON.parse(JSON.stringify(bridge))},
  git:{status:'not_applicable'},checkout:{mode:'shared'},assemblyPolicy:compiler.id,
  material:{contextHash:compiled.compiledHash,promptHash:compiled.compiledHash}})
const record = {id:'manifest',queue:'card_runs',runId:'run',turn:0,parentId:null,manifest,createdAt:new Date().toISOString()}
const timings = {authorization:[],catalog:[],retrieval:[],selection:[]}
async function measure(key,operation) {
  const start = performance.now()
  try {return await operation()}
  finally {timings[key].push(Math.round(performance.now()-start))}
}
const runtime = {...knowledgeRuntime,retrieval:Object.create(knowledgeRuntime.retrieval)}
runtime.retrieval.retrieve = input => measure('retrieval',()=>knowledgeRuntime.retrieval.retrieve(input))
const revalidate = projects.revalidateSelection.bind(projects)
projects.revalidateSelection = (...args) => measure('selection',()=>revalidate(...args))
let active = true
let revokeDuringLookup = false
const authorize = signal => measure('authorization',async()=>{
  signal.throwIfAborted()
  assert(active,'revoked')
  if (simulatedDelay) await delay(simulatedDelay,undefined,{signal})
  const current = await projects.get('project','actor')
  assert.equal(current.configObservation.hash,project.configObservation.hash)
  if (revokeDuringLookup) active = false
  assert(active,'revoked')
  signal.throwIfAborted()
})
const prepare = knowledgeHost.prepareKnowledgeCandidates
knowledgeHost.prepareKnowledgeCandidates = options => measure('catalog',()=>prepare(options))
const callback = await createKnowledgeBridgeCallback({record,projects,project,permissions,authorize},runtime)
for(const values of Object.values(timings)) values.length=0
const {ContextBridge} = load('context-bridge')
const phases = []
const broker = new ContextBridge({
  record,ownerId:'fixture',limits:bridge.limits,knowledge:{policy:bridge.knowledge,...callback},
  authorize,observe:async()=>({sources:record.manifest.sources}),
  read:async()=>{throw Error('Leitura avulsa fora da fixture')},
  audit:async event=>{phases.push(event.phase)}
})
const start = performance.now()
const response = await broker.query({schemaVersion:1,id:'probe',capability:'knowledge.search',
  parameters:{query:'Bridge autorização',limit:1}})
assert.equal(response.status,'ok',response.error?.code)
await broker.close('fixture_finished')
const searchMs = Math.round(performance.now()-start)
const output = {limit,timeout,simulatedDelay,searchMs,candidates:callback.candidates.length,
  phases,responseBytes:Buffer.byteLength(JSON.stringify(response)),timings:structuredClone(timings)}
assert(searchMs<timeout)
revokeDuringLookup=true
await assert.rejects(()=>callback.search('Bridge',1,new AbortController().signal),/revoked/)
assert(phases.includes('response_prepared'))
console.log(JSON.stringify(output))
