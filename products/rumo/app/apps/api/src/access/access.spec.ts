import './access-contract.spec';
import './access-engine.spec';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AccessGuard,AccessService} from './access';
import type {Db} from '../db';

test('OLX webhook bypasses session only for POST requests with an opaque route secret', async () => {
  const db={} as Db;
  const access=new AccessService(db);
  const guard = new AccessGuard(access, db);
  const secret = 'a'.repeat(43);
  const invoke = (path: string, method: string) => guard.canActivate({
    switchToHttp: () => ({ getRequest: () => ({ path, method, headers: {} }) }),
  } as never);
  assert.equal(await invoke(`/olx/inbound/${secret}`, 'POST'), true);
  await assert.rejects(() => invoke(`/olx/inbound/${secret}`, 'GET'), /Faça login/);
  await assert.rejects(() => invoke('/olx/inbound/short', 'POST'), /Faça login/);
  await assert.rejects(() => invoke(`/olx/inbound/${secret}!`, 'POST'), /Faça login/);
});
