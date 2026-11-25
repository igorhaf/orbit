export function boardMembershipAllowsPermission(input: {
  hasGlobalPermission: boolean;
  hasWorkspacePermission: boolean;
  hasDirectBoardMembership: boolean;
  isWorkspaceBoard: boolean;
  workspacesEnabled: boolean;
  isInbox: boolean;
  isInboxOwner: boolean;
}): boolean {
  return input.hasGlobalPermission
    && (!input.isWorkspaceBoard || input.workspacesEnabled)
    && (input.hasWorkspacePermission || (input.hasDirectBoardMembership && (!input.isInbox || input.isInboxOwner)));
}
