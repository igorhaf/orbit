import test from 'node:test';
import assert from 'node:assert/strict';
import * as compatibility from './api';
import * as client from './api-client';
import * as session from './session';
import * as views from './view-helpers';
import type {Card as CompatibleCard, User as CompatibleUser} from './api';
import type {Card, User} from './api-contract';

test('API compatibility entrypoint preserves shared runtime exports and public DTOs',()=>{
  const expected={...client,...session,...views};
  assert.deepEqual(Object.keys(compatibility).sort(),Object.keys(expected).sort());
  for(const key of Object.keys(expected) as (keyof typeof expected)[]){
    assert.equal(compatibility[key],expected[key]);
  }
  const card:Pick<Card,'id'>={id:'fixture-card'},user:Pick<User,'id'>={id:'fixture-user'};
  const legacyCard:Pick<CompatibleCard,'id'>=card,legacyUser:Pick<CompatibleUser,'id'>=user;
  assert.equal(legacyCard,card);assert.equal(legacyUser,user);
});
