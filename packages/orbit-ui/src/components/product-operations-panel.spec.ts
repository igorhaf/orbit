import assert from 'node:assert/strict';
import test from 'node:test';
import {summarizeProductOperations,type ProductMonitoringSummary} from './product-operations-panel';

test('summarizes available counters and preserves unavailable sources',()=>{
 const base:ProductMonitoringSummary={window:'30 dias',queues:{status:'available',byKindAndStatus:[{kind:'prompt',status:'success',count:3},{kind:'execution',status:'failed',count:2},{kind:'comment',status:'error',count:1}]},backups:{status:'unavailable',byKindAndStatus:[]},rag:{domainAssistant:{status:'unavailable',lexical_searches:0,vector_searches:0},dynamicSearch:{status:'unavailable',searches:0,failures:0}}};
 assert.deepEqual(summarizeProductOperations(base),{queued:6,queueFailures:3,backupCopies:null,modes:null});
 assert.deepEqual(summarizeProductOperations({...base,queues:{status:'available',byKindAndStatus:[{kind:'execution',status:'success',count:3,deterministic:1,assisted:1,unknown:1}]}}).modes,{deterministic:1,assisted:1,unknown:1});
 assert.deepEqual(summarizeProductOperations({...base,queues:{status:'unavailable',byKindAndStatus:[]},backups:{status:'available',byKindAndStatus:[]}}),{queued:null,queueFailures:null,backupCopies:0,modes:null});
});
