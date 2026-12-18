import assert from "node:assert/strict";
import { HttpException } from "@nestjs/common";
import { test } from "node:test";
import { PluginRegistry } from "../execution/registries";
import { AccessService } from "../access/access";
import { Db } from "../db";
import { RumoFinanceService } from "./rumo-finance";

function fixture(profileSimulation=false){
  const calls:Array<{sql:string;args:unknown[]}> = [];
  const db={one:async()=>null,query:async(sql:string,args:unknown[]=[])=>{calls.push({sql,args});return [];}};
  const access={isProfileSimulation:()=>profileSimulation,require:async()=>undefined,audit:async()=>undefined};
  const plugins={isEnabled:()=>true};
  return {service:new RumoFinanceService(db as unknown as Db,access as unknown as AccessService,plugins as unknown as PluginRegistry),calls};
}

test("finance webhook history is always scoped to the authenticated owner",async()=>{
  const {service,calls}=fixture();
  await service.listEvents("owner-a");
  assert.equal(calls.length,1);
  assert.match(calls[0].sql,/WHERE owner_id=\$1/);
  assert.deepEqual(calls[0].args,["owner-a"]);
});

test("finance data is unavailable during profile simulation before database access",async()=>{
  const {service,calls}=fixture(true);
  await assert.rejects(()=>service.listEvents("simulation-user"),(error:unknown)=>error instanceof HttpException&&error.getStatus()===403);
  assert.equal(calls.length,0);
});
