import type {WorkspaceResourceType} from '../ports/workspace-groups';

export const workspaceResourceTypes=['vault','notebooks','projects'] as const;
export function isWorkspaceResourceType(type:string):type is WorkspaceResourceType {
  return workspaceResourceTypes.some(known=>known===type);
}
export function isWorkspaceMemberRole(role:unknown):boolean {
  return role===null||['reader','editor','workspace_admin','member'].includes(String(role));
}
