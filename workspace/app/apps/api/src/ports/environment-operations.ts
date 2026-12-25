export type EnvironmentAction = 'start' | 'stop' | 'restart';
export type OperationBody = Record<string, unknown>;
export type ProjectInput = {
  requestId: string;
  title: string;
  groupId: string;
  environmentId: string;
  lists?: string[];
  sourceJobId?: string;
  demandIds?: string[];
};
export interface EnvironmentPorts {
  enabled(): boolean;
  authorize(user: string, permission: 'environments.read' | 'environments.manage'): Promise<unknown>;
  fail(message: string, status: number): never;
  host: { overview(): Promise<unknown>; authorizedAction?(actor:string,id:string,action:EnvironmentAction):Promise<unknown>; action(id: string, action: EnvironmentAction): Promise<unknown> };
  rag: { overview(): Promise<unknown>; aiEconomy(days: number): Promise<unknown> };
  releases: {
    handle(
      path: string,
      method: 'GET' | 'POST',
      user: string,
      body?: OperationBody,
      authorization?: string,
    ): Promise<unknown>;
  };
  provisioning: {
    createEnvironment(input: OperationBody): Promise<unknown>;
    workspaceGroups(authorization: string): Promise<unknown>;
    provisioningOptions(authorization: string): Promise<unknown>;
    createWorkspaceProject(input: ProjectInput, authorization: string): Promise<unknown>;
  };
  spider: {
    overview(): Promise<unknown>;
    logs(id: string, after?: string): Promise<unknown>;
    demands(id: string): Promise<unknown>;
    approveDemand(id: string, demandId: string, reason: string): Promise<unknown>;
    action(id: string, action: 'retry' | 'intervene', reason: string): Promise<unknown>;
  };
}
