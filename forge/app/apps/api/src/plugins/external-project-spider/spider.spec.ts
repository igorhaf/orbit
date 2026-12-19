import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchPublicPage, parsePublicDocument, redactSensitiveText, resolvePublicHttpTarget, UnsafeSpiderTargetError } from './crawler';
import { ICLINIC_COMPONENTS, iclinicProjectSpiderPlugin, validateIclinicDemand } from './saas/iclinic';
import { externalProjectSpiderPlugin } from './definition';
import { definePlugin } from '../sdk';
import { UNTRUSTED_TEXT_TOOL_ARGS } from '../ai/codex-provider';

const publicResolver = (hostname: string) => async () => [{ address: hostname === 'public.example' ? '8.8.8.8' : '1.1.1.1', family: 4 as const }];

test('spider plugins have versioned Core compatibility and the iClinic child depends on the agnostic base', () => {
  assert.equal(externalProjectSpiderPlugin.id, 'external-project-spider');
  assert.equal(externalProjectSpiderPlugin.scope, 'workspace', 'Forge discovery evidence is shared within its workspace');
  assert.deepEqual(externalProjectSpiderPlugin.capabilities?.map(({id}) => id), ['spider.read', 'spider.write']);
  assert.equal(iclinicProjectSpiderPlugin.parentPlugin, externalProjectSpiderPlugin.id);
  assert.ok(iclinicProjectSpiderPlugin.dependencies?.includes(externalProjectSpiderPlugin.id));
  assert.equal(definePlugin(externalProjectSpiderPlugin).id, externalProjectSpiderPlugin.id);
});

test('only public HTTP(S) URLs without credentials, query, fragment or nonstandard ports are accepted', async () => {
  const resolver = publicResolver('public.example');
  const good = await resolvePublicHttpTarget('https://public.example/docs', resolver as never);
  assert.equal(good.hostname, 'public.example');
  for (const url of ['http://localhost/', 'http://127.0.0.1/', 'http://public.example:8080/', 'https://u:p@public.example/docs', 'https://public.example/docs?token=x', 'https://public.example/docs#private']) {
    await assert.rejects(() => resolvePublicHttpTarget(url, resolver as never), UnsafeSpiderTargetError);
  }
  await assert.rejects(() => resolvePublicHttpTarget('https://private.example/', (async () => [{ address: '10.0.0.8', family: 4 }]) as never), UnsafeSpiderTargetError);
});

test('redirects are revalidated and never allowed to escape the exact host allowlist', async () => {
  let calls = 0;
  const statuses:Array<number|null>=[];
  const transport = async (target: { url: URL }) => {
    calls++;
    return { url: target.url.toString(), status: 302, contentType: 'text/html', body: Buffer.alloc(0), location: 'https://other.example/private' };
  };
  await assert.rejects(() => fetchPublicPage('https://public.example/start', 'public.example', { resolver: publicResolver('public.example') as never, transport: transport as never, observer:event=>statuses.push(event.statusCode) }), UnsafeSpiderTargetError);
  assert.deepEqual(statuses,[302]);
  assert.equal(calls, 1);
});

test('extracts bounded public text, excludes active/forms content and redacts common identifiers', () => {
  const html = '<title>Docs</title><script>stolen() secret</script><form>nome paciente</form><main>Contato a@b.example CPF 123.456.789-09 token: Bearer xxyy <a href="/next#fragment">próximo</a></main>';
  const parsed = parsePublicDocument(html, 'https://public.example/', 500);
  assert.equal(parsed.title, 'Docs');
  assert.ok(parsed.text.includes('[removido]'));
  assert.ok(!parsed.text.includes('stolen'));
  assert.ok(!parsed.text.includes('nome paciente'));
  assert.equal(parsed.links[0], 'https://public.example/next');
  assert.ok(parsed.sensitiveSignals.includes('email'));
  assert.ok(parsed.sensitiveSignals.includes('cpf'));
  assert.ok(redactSensitiveText('Authorization: Bearer abcdefgh').sensitiveSignals.includes('credencial'));
});

test('iClinic validation preserves observed/inferred/gap and only accepts documented component categories', () => {
  const evidence = new Set(['evidence-1']);
  const observed = { category: ICLINIC_COMPONENTS[0], classification: 'observed', title: 'Evidência', description: 'Texto limitado à fonte.', evidence_note: 'Visível na página pública.', source_evidence_ids: ['evidence-1'] };
  assert.equal(validateIclinicDemand(observed, evidence), true);
  assert.equal(validateIclinicDemand({ ...observed, source_evidence_ids: [] }, evidence), false);
  assert.equal(validateIclinicDemand({ ...observed, category: 'Regra inventada' }, evidence), false);
  assert.equal(validateIclinicDemand({ ...observed, classification: 'inferred', source_evidence_ids: [], evidence_note: 'Pendente de confirmação.' }, evidence), true);
  assert.equal(validateIclinicDemand({ ...observed, source_evidence_ids: ['unrelated-id'] }, evidence), false);
});

test('untrusted-content Codex mode disables shell and code tools', () => {
  assert.ok(UNTRUSTED_TEXT_TOOL_ARGS.includes('--disable'));
  assert.ok(UNTRUSTED_TEXT_TOOL_ARGS.includes('shell_tool'));
  assert.ok(UNTRUSTED_TEXT_TOOL_ARGS.includes('unified_exec'));
  assert.ok(UNTRUSTED_TEXT_TOOL_ARGS.includes('code_mode'));
});
