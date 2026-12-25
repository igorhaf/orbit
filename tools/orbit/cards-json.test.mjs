import test from 'node:test';
import {rehearseCardsJson} from './cards-json-fixture.mjs';

test('T12/T16 isolate Card revisions, EVR, Git history and private CLI events',{timeout:90000},async t=>{
  t.diagnostic(JSON.stringify(await rehearseCardsJson(t)));
});
