import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {inventoryHeaders,verifyInventoryRequest} from './environment-inventory-auth';
const secret='s'.repeat(32), now=Date.now();
const request=()=>({method:'GET',path:'/plugins',remoteAddress:'127.0.0.1',headers:inventoryHeaders('dev',secret,now),runtime:'dev',secret,now});
test('accepts signed inventory once and rejects replay',()=>{const input=request();assert.equal(verifyInventoryRequest(input),true);assert.equal(verifyInventoryRequest(input),false)});
test('rejects wrong audience, expiry, absent secret, credentials and non-inventory requests',()=>{
 for(const changes of [{runtime:'prod'},{now:now+30001},{secret:undefined},{method:'POST'},{path:'/plugins/other'},{remoteAddress:'192.0.2.1'}])assert.equal(verifyInventoryRequest({...request(),...changes}),false);
 for(const name of ['authorization','cookie','x-orbit-profile-simulation']){const input=request();assert.equal(verifyInventoryRequest({...input,headers:{...input.headers,[name]:'value'}}),false)}
 assert.throws(()=>inventoryHeaders('dev',undefined));
});
