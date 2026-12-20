export type ProjectContextObservationScope={projectId:string};
export type ContextResolutionObservationScope=ProjectContextObservationScope&{queue:'card_runs'|'card_ai_runs';cardId:string;runId?:string|null;cardRevision?:number|null};
export type ContextCatalogObservation={resources:readonly unknown[];references?:readonly unknown[]};

export interface ContextOperationObserver {
  resolution<T>(scope:ContextResolutionObservationScope,resolve:()=>Promise<T>):Promise<T>;
  catalog<T extends ContextCatalogObservation>(scope:ProjectContextObservationScope,read:()=>T):Promise<T>;
}
