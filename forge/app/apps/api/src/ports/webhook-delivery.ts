export type WebhookSubscription={id:string;endpoint:string;event_types:string[];active:boolean;created_at:string};
export type WebhookDelivery={id:string;subscription_id:string;endpoint:string;secret_ciphertext:string;event_id:string;event_type:string;event_version:number;workspace_id:string;record_id:string;plugin_id:string;kind:string;state:string;revision:number;occurred_at:string;attempt_count:number};
export interface WebhookStore {
  workspaceExists(workspace:string):Promise<boolean>;
  canManage(user:string,workspace:string):Promise<boolean>;
  subscriptions(workspace:string):Promise<WebhookSubscription[]>;
  deliveries(subscription:string):Promise<Record<string,unknown>[]>;
  create(workspace:string,endpoint:string,events:string[],encryptedSecret:string,user:string):Promise<{id:string}|null>;
  current(subscription:string,workspace:string):Promise<{endpoint:string;event_types:string[]}|null>;
  update(subscription:string,workspace:string,endpoint:string,events:string[],active:unknown):Promise<void>;
  remove(subscription:string,workspace:string):Promise<void>;
  claim():Promise<WebhookDelivery[]>;
  delivered(id:string,attempt:number):Promise<void>;
  failed(id:string,attempt:number,status:'dead_letter'|'pending',delay:number,code:string):Promise<void>;
}
export interface WebhookHost {
  enabled():boolean;
  eventOptions():Array<{type:string;label:string;version:number}>;
  authorize(user:string,workspace:string):Promise<void>;
  audit(user:string,action:string,subscription:string,workspace:string):Promise<void>;
  id(value:unknown):string;
  text(value:unknown,max:number):string;
  reject(message:string,status:number):never;
  validateTarget(endpoint:string):Promise<unknown>;
  createSecret():{secret:string;ciphertext:string};
  send(endpoint:string,payload:string,ciphertext:string,attempt:number,deliveryId:string):Promise<void>;
  errorCode(error:unknown):string;
}
