import test from "node:test";
import assert from "node:assert/strict";
import { PluginRegistry } from "./registries";
import {resolvePluginDependencies} from "../domain/plugin-manifest";

test("plugin registry accepts Orbita textarea presentation format in record schemas", () => {
  const registry = new PluginRegistry();
  assert.doesNotThrow(() => registry.register({
    id: "textarea-fixture",
    name: "Textarea fixture",
    version: "1.0.0",
    contributions: {
      recordKinds: {
        note: {
          label: "Note",
          schema: { type: "object", additionalProperties: false, properties: { body: { type: "string", format: "textarea" } }, required: ["body"] },
          initial: "draft",
          transitions: { draft: [] },
          example: { body: "Example" },
        },
      },
    },
  }));
});

test("record kinds separate hidden transitions from confirmed plugin-owned transition actions", () => {
  const registry = new PluginRegistry();
  const appointment = {
    label: "Appointment",
    schema: { type: "object", properties: {} },
    initial: "scheduled",
    transitions: { scheduled: ["confirmed", "cancelled"], confirmed: ["cancelled"], cancelled: [] },
    hiddenTransitions: ["cancelled"],
    detailActions: [{
      id: "cancel-appointment", label: "Cancel appointment", states: ["scheduled", "confirmed"], permission: "write" as const,
      transition: {
        state: "cancelled",
        reasonChoices: [{ value: "clinic", label: "Cancelled by clinic" }, { value: "keep", label: "Do not cancel" }],
        noOpValue: "keep", noOpLabel: "Do not cancel", confirmation: "Confirm cancellation?",
      },
    }],
    example: {},
  };
  assert.doesNotThrow(() => registry.register({
    id: "appointment-actions", name: "Appointment actions", version: "1.0.0",
    contributions: { recordKinds: { appointment } },
  }));
  assert.throws(() => new PluginRegistry().register({
    id: "invalid-hidden-transition", name: "Invalid hidden transition", version: "1.0.0",
    contributions: { recordKinds: { appointment: { ...appointment, hiddenTransitions: ["missing"] } } },
  }), /Transições ocultas inválidas/);
  assert.throws(() => new PluginRegistry().register({
    id: "invalid-transition-action", name: "Invalid transition action", version: "1.0.0",
    contributions: { recordKinds: { appointment: { ...appointment, detailActions: [{
      ...appointment.detailActions[0], transition: { ...appointment.detailActions[0].transition, state: "missing" },
    }] } } },
  }), /Ação de registro inválida/);
});

test('dependency traversal visits each shared manifest once and preserves dependency-first order', () => {
  const manifest=(id:string,dependencies:string[]=[])=>({id,name:id,version:'1.0.0',dependencies});
  const graph=new Map<string,ReturnType<typeof manifest>>([['leaf',manifest('leaf')]]);
  for(let level=1;level<=12;level++){
    const dependencies=level===1?['leaf']:[`left-${level-1}`,`right-${level-1}`];
    graph.set(`left-${level}`,manifest(`left-${level}`,dependencies));
    graph.set(`right-${level}`,manifest(`right-${level}`,dependencies));
  }
  graph.set('root',manifest('root',['left-12','right-12']));
  let legacyReads=0,newReads=0;
  const legacy=(id:string):string[]=>{legacyReads++;return [...new Set([...(graph.get(id)?.dependencies||[]).flatMap(legacy),id])];};
  const expected=legacy('root');
  const actual=resolvePluginDependencies({get(id){newReads++;return graph.get(id);}},'root');
  assert.deepEqual(actual,expected);assert.equal(newReads,graph.size);assert.ok(legacyReads>newReads*100);
});
