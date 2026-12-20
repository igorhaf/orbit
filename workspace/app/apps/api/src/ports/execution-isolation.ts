/** Host authority, never derived from a prompt or from a plugin declaration. */
export type IsolatedExecutionContext={runId:string;queue:'card_runs'|'card_ai_runs';root:string;baseCommit:string;cardRevision:number|null};
