export const EXECUTION_RESOURCE_SECURITY=Symbol.for('orbit.execution-resource-security');

/** Resource checks and redaction supplied by the execution host. */
export interface ExecutionResourceSecurity {
  safePath(root:string,path:string,kind?:'file'|'directory',maxFileBytes?:number):Promise<string>;
  readResource(root:string,path:string):Promise<string>;
  containsSecretText(value:string):boolean;
  redactContext(value:string):string;
  redact(value:string):string;
}
