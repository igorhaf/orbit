import assert from "node:assert/strict";
import test from "node:test";
import { PluginRegistry } from "../execution/registries";
import { DropboxPlugin, dropboxPluginDefinition } from "./dropbox.plugin";

test("Dropbox plugin exposes read and sharing actions", () => {
  const plugin = dropboxPluginDefinition({} as DropboxPlugin), registry = new PluginRegistry('dev');
  registry.register(plugin);
  assert.deepEqual((plugin.actions || []).map(action => action.id), ["list_folder", "search_files", "get_metadata", "create_shared_link"]);
  assert.equal(registry.getAction("dropbox", "create_shared_link").requiredCapabilities?.[0], "sharing.write");
  assert.equal(plugin.connectionProvider?.id, "dropbox-oauth");
});

test("Dropbox observes authorized requests and withholds OAuth body measurements", async t => {
  const { DropboxClient } = await import("./dropbox.client");
  const observations: import("../plugins/integration-observation").IntegrationObservation[] = [];
  const db = { one: async () => ({ id: "connection", credentials_encrypted: "fixture" }), query: async () => [] };
  const vault = { open: () => ({ refresh_token: "fixture-refresh" }), seal: () => "sealed" };
  const client = new DropboxClient(db as never, vault as never, item => observations.push(item));
  const responses = [Response.json({ access_token: "fixture-token" }), Response.json({ entries: [] })];
  const originalId = process.env.DROPBOX_CLIENT_ID, originalSecret = process.env.DROPBOX_CLIENT_SECRET;
  process.env.DROPBOX_CLIENT_ID = "fixture-id"; process.env.DROPBOX_CLIENT_SECRET = "fixture-secret";
  t.after(() => {
    if (originalId === undefined) delete process.env.DROPBOX_CLIENT_ID; else process.env.DROPBOX_CLIENT_ID = originalId;
    if (originalSecret === undefined) delete process.env.DROPBOX_CLIENT_SECRET; else process.env.DROPBOX_CLIENT_SECRET = originalSecret;
  });
  const fetch = t.mock.method(globalThis, "fetch", async () => responses.shift()!);
  assert.deepEqual(await client.request("owner", "connection", "files/list_folder", { path: "/fixture" }), { entries: [] });
  assert.equal(fetch.mock.callCount(), 2);
  assert.deepEqual(observations.map(o => [o.component, o.statusCode, o.requestBytes, o.responseBytes, o.failed]), [
    ["dropbox", 200, null, null, false], ["dropbox", 200, Buffer.byteLength('{"path":"/fixture"}'), 14, false],
  ]);
  assert.equal(observations[0].responseDecodeCpuMicros, null);
  assert.doesNotMatch(JSON.stringify(observations), /fixture|entries/);
});

test('Dropbox and GitHub share atomic OAuth state consumption and maintain provider-specific exchange',async t=>{
  const {createHash}=await import('node:crypto');
  const {GitHubPlugin}=await import('../github/github.plugin');
  const states=new Map<string,{owner_id:string;redirect_uri:string}>();const stored:unknown[][]=[];
  const db={query:async(sql:string,params:unknown[])=>{assert.match(sql,/INSERT INTO oauth_states/);states.set(`${params[2]}:${params[0]}`,{owner_id:String(params[1]),redirect_uri:String(params[3])});return [];},one:async(sql:string,params:unknown[])=>{
    if(sql.startsWith('UPDATE oauth_states')){const key=`${params[1]}:${params[0]}`,state=states.get(key);states.delete(key);return state??null;}
    assert.match(sql,/INSERT INTO integration_connections/);stored.push(params);return {id:'connection'};
  }};
  const vault={seal:()=> 'sealed-fixture'};const observations:import('../plugins/integration-observation').IntegrationObservation[]=[];
  const observe=(event:import('../plugins/integration-observation').IntegrationObservation)=>observations.push(event);
  const keys=['DROPBOX_CLIENT_ID','DROPBOX_CLIENT_SECRET','DROPBOX_REDIRECT_URI','GITHUB_CLIENT_ID','GITHUB_CLIENT_SECRET'] as const;
  const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
  t.after(()=>{for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}});
  Object.assign(process.env,{DROPBOX_CLIENT_ID:'fixture-id',DROPBOX_CLIENT_SECRET:'fixture-secret',DROPBOX_REDIRECT_URI:'https://fixture.invalid/dropbox/callback',GITHUB_CLIENT_ID:'fixture-id',GITHUB_CLIENT_SECRET:'fixture-secret'});
  const fetch=t.mock.method(globalThis,'fetch',async(input:string)=>{
    if(input.includes('oauth2/token')||input.includes('oauth/access_token'))return Response.json({access_token:'fixture-access',refresh_token:'fixture-refresh'});
    return input.includes('dropboxapi')?Response.json({account_id:'dropbox-account',name:{display_name:'Dropbox fixture'}}):Response.json({id:42,login:'github-fixture'});
  });
  const dropbox=new DropboxPlugin(db as never,vault as never,{} as never,{} as never,observe);
  const github=new GitHubPlugin(db as never,vault as never,{} as never,{} as never,observe);
  for(const [id,plugin] of [['dropbox',dropbox],['github',github]] as const){
    const url=new URL((await plugin.oauthUrl('owner')).url),state=url.searchParams.get('state')!;
    const hash=createHash('sha256').update(state).digest('hex');assert(states.has(`${id}:${hash}`));assert(!states.has(`${id}:${state}`));
    await assert.rejects(plugin.oauthCallback('code','invalid'),/Estado OAuth inválido/);
    assert.deepEqual(await plugin.oauthCallback('code',state),{id:'connection'});
    await assert.rejects(plugin.oauthCallback('code',state),/Estado OAuth inválido/);
  }
  assert.equal(fetch.mock.callCount(),4);
  assert.deepEqual(stored.map(v=>[v[0],v[1],v[2],v[4]]),[['owner','dropbox','dropbox-account','sealed-fixture'],['owner','github','42','sealed-fixture']]);
  assert.equal(observations.length,4);assert(observations.every(o=>o.requestBytes===null&&o.responseBytes===null&&!o.failed));
});
