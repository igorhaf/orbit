export const GENERIC_WEBHOOK_EVENTS = [
  { type: "record.created", label: "Registro criado", version: 0 },
  { type: "record.updated", label: "Registro atualizado", version: 0 },
] as const;
export function webhookEventOptions(registry: {activePlugins():readonly {recordEvents?:{events:readonly {type:string;label:string;version:number}[]}}[]}): Array<{ type: string; label: string; version: number }> {
  const options = [...GENERIC_WEBHOOK_EVENTS, ...registry.activePlugins().flatMap(plugin => plugin.recordEvents?.events || [])];
  if (new Set(options.map(event => event.type)).size !== options.length) throw new Error("Tipo de webhook declarado por mais de um plugin.");
  return options;
}
export type WebhookResource = { workspace_id: string; id: string; plugin_id: string; kind: string; state: string; revision: number };

export function buildWebhookEnvelope(event: { id: string; event_type: string; event_version: number; workspace_id: string; record_id: string; plugin_id: string; kind: string; state: string; revision: number; occurred_at: string }) {
  if (event.event_type.startsWith("record.")) return {
    id: event.id,
    type: event.event_type,
    workspace_id: event.workspace_id,
    record: { id: event.record_id, plugin_id: event.plugin_id, kind: event.kind, state: event.state, revision: event.revision },
    occurred_at: event.occurred_at,
  };
  return {
    id: event.id,
    type: event.event_type,
    version: event.event_version,
    workspace_id: event.workspace_id,
    resource: { id: event.record_id, kind: event.kind, revision: event.revision },
    occurred_at: event.occurred_at,
  };
}


export function validWebhookEvents(events:unknown,options:readonly {type:string}[]):events is string[]{
  const allowed=new Set(options.map(event=>event.type));
  return Array.isArray(events)&&events.length>0&&events.length<=allowed.size&&events.every(event=>typeof event==='string'&&allowed.has(event))&&new Set(events).size===events.length;
}
export function webhookFailurePolicy(errorCode:string,attempt:number):{status:'dead_letter'|'pending';delay:number}{
  const httpCode=Number(errorCode.slice(5));
  const permanentHttp=Number.isFinite(httpCode)&&(httpCode>=300&&httpCode<400||httpCode>=400&&httpCode<500&&httpCode!==408&&httpCode!==429);
  const terminal=attempt>=8||errorCode==='UNSAFE_DESTINATION'||permanentHttp;
  return {status:terminal?'dead_letter':'pending',delay:Math.min(21600,15*2**Math.min(attempt-1,10))};
}
