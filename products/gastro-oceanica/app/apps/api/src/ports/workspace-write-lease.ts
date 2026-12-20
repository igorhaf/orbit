import type {ChildProcess} from 'node:child_process';

export type WorkspaceWriteLeaseRequest={queue:string;runId:string;cardId:string|null;projectId:string;projectRoot:string;workingDirectory?:string;signal?:AbortSignal;onState?:(state:string)=>void};
export interface WorkspaceWriteLease {
  owner:string;resource:string;signal:AbortSignal;
  assertActive():Promise<void>;
  descriptors():number[];
  trackProcess(child:ChildProcess):void;
  poison(reason:string):void;
}

import type {IsolatedCheckoutRequest} from './execution-run-store';

export type IsolatedCheckoutIdentity={queue:'card_runs'|'card_ai_runs';runId:string;cardId:string;cardRevision:number|null;projectId:string;authorizedProjectRoot:string;workspaceId?:string;request:IsolatedCheckoutRequest;signal?:AbortSignal;continuation?:boolean;onState?:(state:string)=>void};
export type IsolatedCheckout={id:string;root:string;worktreeRoot:string;runDirectory:string;owner:string;baseCommit:string;deferForAnswer():void};
export type IsolatedCheckoutProject={id:string;root:string;workspace_id?:string};
export type FileScopeMeasurement={durationMs:number;hashedFiles:number;hashedBytes:number;retainedFiles:number;retainedBytes:number};
export type FileScopeEvidence={version:number;status:string;observation:string;truncated:boolean;files:unknown[];measurements?:{baseline:FileScopeMeasurement;result:FileScopeMeasurement}};
export interface FileScopeCapture {
  ():Promise<string[]>;
  evidence(maxBytes?:number):Promise<FileScopeEvidence>;
  rollback():Promise<string[]>;
}
export interface ExecutionWorkspaceHost {
  captureIsolation(project:IsolatedCheckoutProject,options?:{reference?:string}):Promise<IsolatedCheckoutRequest>;
  validateIsolation(project:IsolatedCheckoutProject,request:IsolatedCheckoutRequest):Promise<IsolatedCheckoutRequest>;
  withIsolatedCheckout<T>(identity:IsolatedCheckoutIdentity,callback:(checkout:IsolatedCheckout,lease:WorkspaceWriteLease)=>Promise<T>):Promise<T>;
  withWriteLease<T>(request:WorkspaceWriteLeaseRequest,callback:(lease:WorkspaceWriteLease)=>Promise<T>):Promise<T>;
  captureFileScope(root:string,allowed:string[]):Promise<FileScopeCapture>;
}
