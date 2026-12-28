import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import * as forgeContent from "../../../forge/app/apps/api/src/plugins/cards-content";
import * as workspaceContent from "../../../workspace/app/apps/api/src/plugins/cards-content";
import * as exampleBContent from "../../../products/example-b/app/apps/api/src/plugins/cards-content";
import * as fixtureContent from "../../../products/fixture/app/apps/api/src/plugins/cards-content";
import { getCardRevisionsWithCardsPlugin as forgeRevisions } from "../../../forge/app/apps/api/src/plugins/cards-history";
import { getCardRevisionsWithCardsPlugin as workspaceRevisions } from "../../../workspace/app/apps/api/src/plugins/cards-history";
import { getCardRevisionsWithCardsPlugin as exampleBRevisions } from "../../../products/example-b/app/apps/api/src/plugins/cards-history";
import { getCardRevisionsWithCardsPlugin as fixtureRevisions } from "../../../products/fixture/app/apps/api/src/plugins/cards-history";
import { updateCardWithCardsPlugin as forgeUpdate, updateMirrorCardWithCardsPlugin as forgeMirrorUpdate, getCardUpdateDiff as forgeDiff } from "../../../forge/app/apps/api/src/plugins/cards-update";
import { updateCardWithCardsPlugin as workspaceUpdate, updateMirrorCardWithCardsPlugin as workspaceMirrorUpdate, getCardUpdateDiff as workspaceDiff } from "../../../workspace/app/apps/api/src/plugins/cards-update";
import { updateCardWithCardsPlugin as exampleBUpdate, updateMirrorCardWithCardsPlugin as exampleBMirrorUpdate, getCardUpdateDiff as exampleBDiff } from "../../../products/example-b/app/apps/api/src/plugins/cards-update";
import { updateCardWithCardsPlugin as fixtureUpdate, updateMirrorCardWithCardsPlugin as fixtureMirrorUpdate, getCardUpdateDiff as fixtureDiff } from "../../../products/fixture/app/apps/api/src/plugins/cards-update";
import {editCardWithCardsPlugin,normalizeCardsScheduleUpdate,type CardsEditHost,type CardsUpdateFields} from "./cards-update";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../..");
const runtimes = [
  ["Forge", forgeUpdate, "forge/app/apps/api/src/main.ts"],
  ["Workspace", workspaceUpdate, "workspace/app/apps/api/src/main.ts"],
  ["ExampleB", exampleBUpdate, "products/example-b/app/apps/api/src/main.ts"],
  ["ExampleA", fixtureUpdate, "products/fixture/app/apps/api/src/main.ts"],
] as const;

function fields(restoreArchived = false): CardsUpdateFields {
  return {
    id: "card-1", title: "Título", description: "Descrição", startDate: null,
    dueDate: null, reminderMinutes: null, recurrence: null, listId: "list-1",
    position: 2, kind: "normal", targetBoardId: null, linkUrl: null,
    scheduleStart: null, scheduleEnd: null, scheduleAllDay: false,
    scheduleTimeZone: null, expectedRevision: 7, restoreArchived,
  };
}

for (const [runtime, update, mainPath] of runtimes) {
  test(`${runtime} updateCard is wired to the shared Cards persistence contract`, async () => {
    let captured: { sql: string; args?: unknown[] } | undefined;
    const host = {
      async one<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, args?: unknown[]) {
        captured = { sql, args };
        return { id: "card-1", card_revision: 8 } as T;
      },
    };
    let effectsCalled = false;
    const result = await update(host, fields(runtime === "Workspace"), { afterPersist: async card => { effectsCalled = card.id === "card-1"; } });
    assert.equal(result?.id, "card-1");
    assert.equal(effectsCalled, true);
    assert.match(captured?.sql || "", /WHERE id=\$1 AND \(\$17::integer IS NULL OR card_revision=\$17\)/);
    assert.match(captured?.sql || "", /schedule_time_zone=\$16/);
    assert.match(captured?.sql || "", /archived_at=CASE WHEN \$18::boolean THEN NULL ELSE archived_at END/);
    assert.deepEqual(captured?.args?.slice(0, 17), ["card-1", "Título", "Descrição", null, null, null, null,
      "list-1", 2, "normal", null, null, null, null, false, null, 7]);
    assert.equal(captured?.args?.[17], runtime === "Workspace");

    const main = readFileSync(resolve(root, mainPath), "utf8");
    assert.match(main, /return editCardWithCardsPlugin\(this\.db/);
    assert.match(main, /activity: async/);
  });
}

const mirrorRuntimes = [
  ["Forge", forgeMirrorUpdate], ["Workspace", workspaceMirrorUpdate],
  ["ExampleB", exampleBMirrorUpdate], ["ExampleA", fixtureMirrorUpdate],
] as const;

for (const [runtime, updateMirror] of mirrorRuntimes) {
  test(`${runtime} mirror placement uses the shared Cards persistence contract`, async () => {
    let args: unknown[] | undefined;
    const host = {
      async one<T extends Record<string, unknown> = Record<string, unknown>>(_sql: string, values?: unknown[]) {
        args = values;
        return { id: "mirror-card" } as T;
      },
    };
    const result = await updateMirror(host, { id: "mirror-card", listId: "list-2", position: 3, expanded: true });
    assert.equal(result?.id, "mirror-card");
    assert.deepEqual(args, ["mirror-card", "list-2", 3, true]);
  });
}

test("host-only updateCard differences remain explicit and preserve product effects", () => {
  const forge = readFileSync(resolve(root, "forge/app/apps/api/src/main.ts"), "utf8");
  const workspace = readFileSync(resolve(root, "workspace/app/apps/api/src/main.ts"), "utf8");
  const exampleB = readFileSync(resolve(root, "products/example-b/app/apps/api/src/main.ts"), "utf8");
  const fixture = readFileSync(resolve(root, "products/fixture/app/apps/api/src/main.ts"), "utf8");
  assert.match(workspace, /id,userId,body,options\)/);
  const shared=readFileSync(resolve(root,"packages/orbit-cards/src/cards-update.ts"),"utf8");
  assert.match(shared, /restoreArchived:options\.restoreArchived===true/);
  assert.match(shared, /options\.enqueueAutorun!==false/);
  assert.match(forge, /prompts\.autorunCardRevision/);
  assert.doesNotMatch(exampleB, /prompts\.autorunCardRevision/);
  assert.doesNotMatch(fixture, /prompts\.autorunCardRevision/);
  const diffInput={previousListId:"list-1",nextListId:"list-2",title:"New",titleProvided:true,descriptionProvided:false,
    dueDateProvided:false,startDateProvided:false,scheduleProvided:false,scheduleStartProvided:false,scheduleEndProvided:false,
    scheduleAssigned:false,previousRevision:3,nextRevision:4};
  const diffs=[forgeDiff(diffInput),workspaceDiff(diffInput),exampleBDiff(diffInput),fixtureDiff(diffInput)];
  assert.deepEqual(diffs[0],{moved:true,hasActivity:true,action:"moveu um cartão",revisionChanged:true,shouldAutorun:true});
  assert.deepEqual(diffs.slice(1),[diffs[0],diffs[0],diffs[0]]);
  for(const main of [forge,workspace,exampleB,fixture])assert.match(main,/editCardWithCardsPlugin\(/);
  assert.match(shared,/getCardUpdateDiff\(/);
});

const contentRuntimes = [
  ["Forge", forgeContent, forgeRevisions, "forge/app/apps/api/src/main.ts"],
  ["Workspace", workspaceContent, workspaceRevisions, "workspace/app/apps/api/src/main.ts"],
  ["ExampleB", exampleBContent, exampleBRevisions, "products/example-b/app/apps/api/src/main.ts"],
  ["ExampleA", fixtureContent, fixtureRevisions, "products/fixture/app/apps/api/src/main.ts"],
] as const;

for (const [runtime, content, revisions, mainPath] of contentRuntimes) {
  test(`${runtime} card revision reads use shared Cards history`, async () => {
    let captured: { sql: string; args?: unknown[] } | undefined;
    const host = { async query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, args?: unknown[]) {
      captured = { sql, args }; return [{ card_id: "card-1", revision: 4 }] as unknown as T[];
    } };
    assert.equal((await revisions(host, "card-1"))[0].revision, 4);
    assert.match(captured?.sql || "", /FROM card_revisions WHERE card_id=\$1 ORDER BY revision DESC LIMIT 100/);
    assert.deepEqual(captured?.args, ["card-1"]);
    assert.match(readFileSync(resolve(root, mainPath), "utf8"), /getCardRevisionsWithCardsPlugin\(this\.db,id\)/);
  });

  test(`${runtime} card details compose generic comments, checklist and attachments with host adapters`, async () => {
    const queries: string[] = [];
    const host = { async query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string) {
      queries.push(sql);
      if (sql.includes("FROM comments c JOIN users")) return [{ id: "comment-1", author_name: "Ada" }] as unknown as T[];
      if (sql.includes("FROM checklist_items")) return [{ id: "item-1" }] as unknown as T[];
      if (sql.includes("FROM attachments")) return [{ id: "attachment-1" }] as unknown as T[];
      return [] as T[];
    }, async one<T extends Record<string, unknown> = Record<string, unknown>>(sql: string) {
      if (sql.includes("JOIN lists")) return { board_id: "board-1" } as unknown as T;
      return { card_id: "card-1" } as unknown as T;
    } };
    const result = await content.getCardDetailsWithCardsPlugin(host, {
      cardId: "card-1", userId: "user-1",
      enrichComments: async comments => comments.map(comment => ({ ...comment, ai_status: null, ai_error: null })),
      listExternalResources: async () => [{ id: "external-1" }],
    });
    assert.equal((result.comments[0] as Record<string, unknown>).ai_status, null);
    assert.equal(result.checklist[0].id, "item-1");
    assert.equal(result.attachments[0].id, "attachment-1");
    assert.deepEqual(result.externalResources, [{ id: "external-1" }]);
    assert.equal((await content.getCardBoardIdWithCardsPlugin<{ board_id: string }>(host, "card-1"))?.board_id, "board-1");
    assert.equal((await content.getChecklistItemCardIdWithCardsPlugin<{ card_id: string }>(host, "item-1"))?.card_id, "card-1");
    assert.equal(queries.length, 3);
    const main = readFileSync(resolve(root, mainPath), "utf8");
    assert.match(main, /getCardDetailsWithCardsPlugin\(this\.db/);
    assert.match(main, /card_ai_comment_jobs/);
    assert.match(main, /FROM external_resources/);
  });

  test(`${runtime} attachment storage SQL stays behind Cards while backup and ACL remain host-owned`, async () => {
    const calls: { sql: string; args?: unknown[] }[] = [];
    const host = {
      async query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, args?: unknown[]) { calls.push({ sql, args }); return [] as T[]; },
      async one<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, args?: unknown[]) {
        calls.push({ sql, args });
        if (sql.startsWith("INSERT INTO attachments")) return { id: "attachment-1" } as unknown as T;
        if (sql.startsWith("SELECT * FROM attachments")) return { id: "attachment-1", card_id: "card-1", data: new Uint8Array([1]) } as unknown as T;
        return { id: "comment-attachment-1", card_id: "card-1", data: new Uint8Array([1]) } as unknown as T;
      },
    };
    const created = await content.addCardAttachmentWithCardsPlugin<{ id: string }>(host, {
      cardId: "card-1", name: "a.txt", mimeType: "text/plain", data: new Uint8Array([1, 2]),
    });
    assert.equal(created?.id, "attachment-1");
    assert.deepEqual(calls[0].args, ["card-1", "file", "a.txt", "text/plain", 2, new Uint8Array([1, 2])]);
    assert.equal((await content.getCardAttachmentWithCardsPlugin(host, "attachment-1"))?.card_id, "card-1");
    assert.equal((await content.getCommentAttachmentWithCardsPlugin(host, "comment-attachment-1"))?.card_id, "card-1");
    const main = readFileSync(resolve(root, mainPath), "utf8");
    assert.match(main, /this\.contentCard\(attachment\.card_id,userId\)/);
    assert.match(main, /syncAttachment\(userId,'card',attachment\.id\)/);
  });
}

test("all four hosts route generic comment, attachment and checklist persistence through Cards adapters", () => {
  for (const [, , , mainPath] of contentRuntimes) {
    const main = readFileSync(resolve(root, mainPath), "utf8");
    for (const helper of [
      "insertCommentBundleWithCardsPlugin", "addCardAttachmentWithCardsPlugin",
      "createCardCommentWithCardsPlugin",
      "getCardBoardIdWithCardsPlugin", "getChecklistItemCardIdWithCardsPlugin",
      "getCardAttachmentWithCardsPlugin", "getCommentAttachmentWithCardsPlugin",
      "updateCommentWithCardsPlugin", "deleteCommentWithCardsPlugin",
      "createChecklistItemWithCardsPlugin", "updateChecklistItemWithCardsPlugin",
      "deleteChecklistItemWithCardsPlugin",
    ]) assert.ok(main.includes(helper), `${mainPath} does not call ${helper}`);
    assert.ok(main.includes("this.contentCard("), `${mainPath} lost host content authorization`);
    assert.ok(main.includes("this.features.record("), `${mainPath} lost host activity events`);
    assert.ok(main.includes("syncAttachment("), `${mainPath} lost host backup adapter`);
    assert.ok(main.includes("EMAIL_INGEST_TOKEN"), `${mainPath} lost host email-token authorization`);
    assert.ok(main.includes("createCardCommentWithCardsPlugin(this.db"), `${mainPath} bypasses the Cards comment insert`);
  }
});

test("Cards comment bundles and checklist mutations retain atomic generic persistence", async () => {
  const calls: { sql: string; args?: unknown[] }[] = [];
  const client = {
    async query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, args?: unknown[]) {
      calls.push({ sql, args });
      if (sql.startsWith("INSERT INTO comments")) return { rows: [{ id: "comment-1" }] as unknown as T[] };
      if (sql.startsWith("INSERT INTO comment_attachments")) return { rows: [{ id: "attachment-1" }] as unknown as T[] };
      return { rows: [] as T[] };
    }, release() {},
  };
  const bundle = await fixtureContent.insertCommentBundleWithCardsPlugin({ async connect() { return client; } }, {
    cardId: "card-1", userId: "user-1", body: "comment", attachments: [{ kind: "file", name: "a.txt", url: null, targetId: null, mimeType: "text/plain", data: new Uint8Array([1]) }],
  });
  assert.deepEqual(bundle.fileAttachmentIds, ["attachment-1"]);
  assert.ok(calls.some(call => call.sql === "BEGIN")); assert.ok(calls.some(call => call.sql === "COMMIT"));

  let args: unknown[] | undefined;
  const host = {
    async query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, values?: unknown[]) { calls.push({ sql, args: values }); return [] as T[]; },
    async one<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, values?: unknown[]) {
      args = values;
      if (sql.startsWith("SELECT id FROM checklists")) return { id: "checklist-1" } as unknown as T;
      if (sql.startsWith("INSERT INTO checklist_items")) return { id: "item-1" } as unknown as T;
      return { id: "row-1" } as unknown as T;
    },
  };
  const inboundComment = await fixtureContent.createCardCommentWithCardsPlugin(host, { cardId: "card-1", userId: "user-1", body: "email" });
  assert.equal(inboundComment?.id, "row-1");
  const item = await fixtureContent.createChecklistItemWithCardsPlugin(host, { cardId: "card-1", text: "todo", dueDate: null });
  assert.equal(item?.id, "item-1"); assert.deepEqual(args, ["card-1", "checklist-1", "todo", null]);
  await fixtureContent.updateChecklistItemWithCardsPlugin(host, { id: "item-1", text: "todo", completed: true, setDueDate: false, dueDate: null });
  await fixtureContent.deleteChecklistItemWithCardsPlugin(host, "item-1");
  await fixtureContent.updateCommentWithCardsPlugin(host, "comment-1", "edited");
  await fixtureContent.deleteCommentWithCardsPlugin(host, "comment-1", "answer-1");
  assert.ok(calls.some(call => call.sql.startsWith("DELETE FROM checklist_items")));
  assert.ok(calls.some(call => call.sql.startsWith("DELETE FROM comments")));
});


test("generic schedule update preserves the four host policies and precedence",()=>{
 const policy={fail:(message:string):never=>{throw new Error(message)},value:(value:unknown)=>String(value),optionalText:(value:unknown)=>String(value),optionalDate:(value:unknown)=>value?new Date(String(value)):null,dueDateFromTitle:()=>new Date('2026-12-21T00:00:00Z'),recurrenceOptions:new Set(['daily']),reminderOptions:new Set([15])};
 const original={schedule_start_at:null,schedule_end_at:null,schedule_all_day:false,schedule_time_zone:null,start_date:null,due_date:null,recurrence:null,reminder_minutes:null};
 const schedule=normalizeCardsScheduleUpdate(original,{schedule:{startAt:'2026-12-20T12:00:00Z',endAt:'2026-12-20T13:00:00Z',allDay:false,timeZone:'America/Recife'},recurrence:'daily',reminder_minutes:15},'Task','normal',policy);
 assert.equal(schedule.dueDate?.toISOString(),'2026-12-20T12:00:00.000Z');assert.equal(schedule.recurrence,'daily');assert.equal(schedule.reminder,15);assert.equal(schedule.scheduleTimeZone,'America/Recife');
 assert.equal(normalizeCardsScheduleUpdate(original,{title:'Title'},'Title','normal',policy).dueDate?.toISOString(),'2026-12-21T00:00:00.000Z');
 assert.throws(()=>normalizeCardsScheduleUpdate(original,{recurrence:'daily'},'Task','normal',policy),/vencimento/);
 assert.throws(()=>normalizeCardsScheduleUpdate(original,{schedule:{startAt:'2026-12-20T12:00:00Z',endAt:'2026-12-20T09:00:00Z'}},'Task','normal',policy),/fim do agendamento/);
 for(const [, ,mainPath] of runtimes)assert.match(readFileSync(resolve(root,mainPath),'utf8'),/editCardWithCardsPlugin\(this\.db,/);
});


test("generic edit delegates board authorization, validates revision, and emits only host-authorized effects",async()=>{
 const calls:string[]=[];let persisted:unknown[]|undefined;
 const original={id:'card-1',list_id:'list-1',kind:'normal',title:'Old',description:'Existing',position:0,card_revision:1,mirror_source_id:'',mirror_expanded:false,start_date:null,due_date:null,recurrence:null,reminder_minutes:null,schedule_start_at:null,schedule_end_at:null,schedule_all_day:false,schedule_time_zone:null,target_board_id:null,link_url:null};
 const db={async one<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T|null>{if(sql.startsWith('SELECT *'))return original as unknown as T;persisted=args;return {...original,title:args?.[1],card_revision:2} as unknown as T;}};
 const host:CardsEditHost={fail:message=>{throw new Error(message)},value:value=>String(value),optionalText:value=>String(value),optionalDate:value=>value?new Date(String(value)):null,dueDateFromTitle:()=>null,recurrenceOptions:new Set(),reminderOptions:new Set(),uuid:value=>value,validateFields:()=>{calls.push('fields')},cardBoard:async()=>{calls.push('authorize');return 'board'},listBoard:async()=> 'board',classifyTitle:async()=>({kind:'normal',targetBoardId:null,linkUrl:null}),descriptionAfterTitleEdit:(_old,description,_title,next)=>next??description,assertCardTextSafe:()=>{},activity:async()=>{calls.push('activity')},afterRevision:async()=>{calls.push('revision')}};
 const result=await editCardWithCardsPlugin(db,host,'card-1','actor',{title:'New',expected_card_revision:1},{enqueueAutorun:false,restoreArchived:true});
 assert.equal(result?.title,'New');assert.deepEqual(calls,['fields','authorize','activity']);assert.equal(persisted?.[16],1);assert.equal(persisted?.[17],true);
 await editCardWithCardsPlugin(db,host,'card-1','actor',{title:'New',expected_card_revision:1});assert.equal(calls.at(-1),'revision');
 await assert.rejects(editCardWithCardsPlugin(db,host,'card-1','actor',{expected_card_revision:0}),/Revisão esperada/);
});
