import assert from "node:assert/strict";
import { test } from "node:test";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HttpException } from "@nestjs/common";
import { CodexAiService } from "./ai/codex-provider";
import { RumoAssistantController } from "./rumo-assistant";

test("CodexAiService forwards actual text deltas while keeping the final response and read-only policy", async () => {
  const directory = await mkdtemp(join(tmpdir(), "orbit-rumo-assistant-stream-"));
  const executable = join(directory, "fake-codex.mjs");
  const previous = process.env.CODEX_BIN, previousArgs = process.env.ORBIT_ASSISTANT_TEST_ARGS;
  const argsFile = join(directory, "codex-args.json");
  const deltas: string[] = [];
  try {
    await writeFile(executable, `#!/usr/bin/env node
import {writeFile} from 'node:fs/promises';
const args=process.argv.slice(2), output=args[args.indexOf('--output-last-message')+1];
await writeFile(process.env.ORBIT_ASSISTANT_TEST_ARGS,JSON.stringify(args));
let prompt='';for await(const chunk of process.stdin)prompt+=chunk;
process.stdout.write(JSON.stringify({type:'message.delta',delta:'Encontrei '})+'\\n');
process.stdout.write(JSON.stringify({type:'message.delta',delta:'uma tarefa.'})+'\\n');
await writeFile(output,'Encontrei uma tarefa.');
`);
    await chmod(executable, 0o755);
    process.env.CODEX_BIN = executable;
    process.env.ORBIT_ASSISTANT_TEST_ARGS = argsFile;
    const service = new CodexAiService();
    Object.assign(service, { codexHome: async () => directory });
    const result = await service.complete(
      "Responda somente com os dados consultados.",
      "gpt-6-luna",
      "low",
      undefined,
      text => deltas.push(text),
    );
    assert.equal(result, "Encontrei uma tarefa.");
    assert.deepEqual(deltas, ["Encontrei ", "uma tarefa."]);
    const args=JSON.parse(await readFile(argsFile,"utf8")) as string[];
    assert.ok(args.includes("--json"));
    assert.ok(args.includes("--sandbox")&&args[args.indexOf("--sandbox")+1]==="read-only");
    assert.equal(args.includes("--dangerously-bypass-approvals-and-sandbox"),false);
  } finally {
    if (previous === undefined) delete process.env.CODEX_BIN;
    else process.env.CODEX_BIN = previous;
    if (previousArgs === undefined) delete process.env.ORBIT_ASSISTANT_TEST_ARGS;
    else process.env.ORBIT_ASSISTANT_TEST_ARGS = previousArgs;
    await rm(directory, { recursive: true, force: true });
  }
});

test("Rumo assistant stream controller emits progress, deltas and the persisted final result as SSE", async () => {
  const chunks: string[] = [], headers: Record<string,string> = {};
  let ended = false, status = 0;
  const result={conversation_id:"conversation-1",user_message:{id:"user-1",role:"user",content:"pergunta"},assistant_message:{id:"assistant-1",role:"assistant",status:"success",content:"resposta"}};
  const service={send:async(user:string,_body:unknown,onEvent?:(event:unknown)=>void)=>{assert.equal(user,"owner-1");onEvent?.({type:"status",status:"running"});onEvent?.({type:"delta",text:"resposta"});return result}};
  const controller=new RumoAssistantController(service as never);
  const response={
    writableEnded:ended,
    status(value:number){status=value;return this},
    set(value:Record<string,string>){Object.assign(headers,value);return this},
    flushHeaders(){},
    write(value:string){chunks.push(value);return true},
    end(){ended=true;this.writableEnded=true},
  };
  await controller.stream({orbitActor:"owner-1"} as never,{},response as never);
  assert.equal(status,200);
  assert.equal(headers["Content-Type"],"text/event-stream; charset=utf-8");
  assert.equal(ended,true);
  const events=chunks.filter(chunk=>chunk.startsWith("data:")).map(chunk=>JSON.parse(chunk.slice(6).trim()));
  assert.deepEqual(events,[{type:"status",status:"running"},{type:"delta",text:"resposta"},{type:"done",result}]);
});

test("unauthenticated SSE requests fail before response headers or assistant work begin", async () => {
  let statusCalled=false,sendCalled=false;
  const controller=new RumoAssistantController({send:async()=>{sendCalled=true;return {}}} as never);
  const response={status(){statusCalled=true;return this}};
  await assert.rejects(()=>controller.stream({} as never,{},response as never),(error:unknown)=>error instanceof HttpException&&error.getStatus()===401);
  assert.equal(statusCalled,false);
  assert.equal(sendCalled,false);
});
