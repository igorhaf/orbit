import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LookupAddress } from 'node:dns';
import { pinnedHttpsLookup, resolvePublicHttpsTarget, unsafeHttpsAddress } from './secure-https-target';

function resolver(addresses: LookupAddress[]) {
  return (async () => addresses) as never;
}

test('secure HTTPS target rejects special-use IPv4 and non-global IPv6 addresses', () => {
  for (const address of [
    '0.1.2.3', '10.0.0.1', '100.64.0.1', '127.0.0.1', '169.254.169.254', '172.16.0.1',
    '192.0.0.1', '192.0.2.1', '192.88.99.1', '192.168.0.1', '198.18.0.1', '198.51.100.1',
    '203.0.113.1', '224.0.0.1', '240.0.0.1', '::', '::1', 'fc00::1', 'fd00::1',
    'fe80::1', '2001:db8::1', '2002::1', '::ffff:192.0.2.1',
  ]) assert.equal(unsafeHttpsAddress(address), true, address);
  assert.equal(unsafeHttpsAddress('8.8.8.8'), false);
  assert.equal(unsafeHttpsAddress('2606:4700:4700::1111'), false);
});

test('secure HTTPS target requires standard-port HTTPS without credentials and rejects mixed DNS answers', async () => {
  for (const url of [
    'http://example.com/hook', 'https://user:pass@example.com/hook',
    'https://example.com:8443/hook', 'not a URL',
  ]) await assert.rejects(resolvePublicHttpsTarget(url, resolver([{ address: '8.8.8.8', family: 4 }])));

  await assert.rejects(resolvePublicHttpsTarget('https://example.com/hook', resolver([
    { address: '8.8.8.8', family: 4 }, { address: '127.0.0.1', family: 4 },
  ])));
  await assert.rejects(resolvePublicHttpsTarget('https://unresolved.example/hook', (async () => []) as never));
});

test('secure HTTPS target pins the validated address and hostname for the connection lookup', async () => {
  const target = await resolvePublicHttpsTarget('https://example.com/hook', resolver([
    { address: '8.8.8.8', family: 4 }, { address: '1.1.1.1', family: 4 },
  ]));
  const lookup = pinnedHttpsLookup(target) as unknown as (
    hostname: string,
    options: { all?: boolean },
    callback: (error: Error | null, address: string | LookupAddress[], family?: number) => void,
  ) => void;
  const pinned = await new Promise<LookupAddress[]>((resolve, reject) => {
    lookup('example.com', { all: true }, (error, address) => {
      if (error) reject(error);
      else resolve(Array.isArray(address) ? address : [{ address, family: 0 }]);
    });
  });
  assert.deepEqual(pinned, [{ address: '8.8.8.8', family: 4 }]);
  await new Promise<void>((resolve) => {
    lookup('attacker.example', {}, (error) => {
      assert.ok(error);
      resolve();
    });
  });
});
