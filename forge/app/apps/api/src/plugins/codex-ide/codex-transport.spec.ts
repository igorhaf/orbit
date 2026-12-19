import assert from 'node:assert/strict';
import test from 'node:test';
import {codexAppServerArgs} from './transport';

test('Codex app-server uses supported subcommand options and remains read-only',()=>{
  const args=codexAppServerArgs();
  assert.equal(args[0],'app-server');
  assert.ok(args.includes('approval_policy="never"'));
  assert.ok(args.includes('sandbox_mode="read-only"'));
  assert.ok(args.includes('mcp_servers={}'));
  assert.deepEqual(args.slice(1,5),['--disable','multi_agent','--disable','multi_agent_v2']);
  assert.ok(!args.includes('--ignore-user-config'));
  assert.ok(!args.includes('code_mode_tool_search'));
});
