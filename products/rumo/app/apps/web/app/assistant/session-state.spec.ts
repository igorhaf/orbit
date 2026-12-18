import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assistantSessionFailureState} from './session-state';

test('only an unauthorized API response switches the assistant to login',()=>{
  assert.equal(assistantSessionFailureState(Object.assign(new Error('expired'),{status:401})),'unauthenticated');
  assert.equal(assistantSessionFailureState(Object.assign(new Error('server unavailable'),{status:503})),'unavailable');
  assert.equal(assistantSessionFailureState(new Error('network failure')),'unavailable');
});
