import assert from "node:assert/strict";
import { test } from "node:test";
import { PluggyClient, PluggyClientError } from "./pluggy-client";
import type {IntegrationObservation} from './integration-observation';

const response=(body:unknown,status=200,headers?:Record<string,string>)=>new Response(JSON.stringify(body),{status,headers});

test("Pluggy client authenticates against production and reuses its short lived API key",async()=>{
  const calls:Array<{url:string;method:string;headers:Headers}> = [];
  const client=new PluggyClient({clientId:"local-client",clientSecret:"local-secret"},async(input,init)=>{
    calls.push({url:String(input),method:init?.method||"GET",headers:new Headers(init?.headers)});
    return calls.length===1?response({apiKey:"k".repeat(32)}):response({id:"item-1",status:"UPDATED"});
  },()=>1_000);
  assert.deepEqual(await client.testCredentials(),{authenticated:true,expiresAt:new Date(7_201_000).toISOString(),production:true});
  assert.deepEqual(await client.getItem("item-1"),{id:"item-1",status:"UPDATED"});
  assert.equal(calls.length,2);
  assert.equal(new URL(calls[0].url).origin,"https://api.pluggy.ai");
  assert.equal(calls[0].method,"POST");
  assert.equal(calls[1].headers.get("x-api-key"),"k".repeat(32));
});

test("Pluggy client retries rate limit responses with a bounded delay",async()=>{
  let calls=0;
  const observations:IntegrationObservation[]=[];
  const client=new PluggyClient({clientId:"local-client",clientSecret:"local-secret"},async()=>{
    calls++;
    return calls===1?response({apiKey:"k".repeat(32)}):calls===2?response({},429,{"Retry-After":"0"}):response({id:"item-1"});
  },undefined,event=>observations.push(event));
  assert.deepEqual(await client.getItem("item-1"),{id:"item-1"});
  assert.equal(calls,3);
  assert.deepEqual(observations.map(({attempt,statusCode,requestBytes,responseBytes,failed})=>({attempt,statusCode,requestBytes,responseBytes,failed})),[
    {attempt:1,statusCode:200,requestBytes:null,responseBytes:null,failed:false},
    {attempt:1,statusCode:429,requestBytes:0,responseBytes:2,failed:true},
    {attempt:2,statusCode:200,requestBytes:0,responseBytes:Buffer.byteLength(JSON.stringify({id:'item-1'})),failed:false},
  ]);
});

test("Pluggy client rejects failed production authentication without leaking remote text",async()=>{
  const client=new PluggyClient({clientId:"local-client",clientSecret:"local-secret"},async()=>response({codeDescription:"REMOTE_PRIVATE_ERROR",message:"sensitive response"},401));
  await assert.rejects(()=>client.testCredentials(),(error:unknown)=>error instanceof PluggyClientError&&error.status===401&&error.code==="HTTP_401"&&!error.message.includes("sensitive response"));
});
