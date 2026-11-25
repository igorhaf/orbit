import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boardMembershipAllowsPermission } from './board-membership';

test('board membership grants only the requested global permission within its board', () => {
  assert.equal(boardMembershipAllowsPermission({
    hasGlobalPermission: true,
    hasWorkspacePermission: false,
    hasDirectBoardMembership: true,
    isWorkspaceBoard: false,
    workspacesEnabled: true,
    isInbox: false,
    isInboxOwner: false,
  }), true);
  assert.equal(boardMembershipAllowsPermission({
    hasGlobalPermission: true,
    hasWorkspacePermission: false,
    hasDirectBoardMembership: false,
    isWorkspaceBoard: false,
    workspacesEnabled: true,
    isInbox: false,
    isInboxOwner: false,
  }), false);
  assert.equal(boardMembershipAllowsPermission({
    hasGlobalPermission: false,
    hasWorkspacePermission: true,
    hasDirectBoardMembership: true,
    isWorkspaceBoard: true,
    workspacesEnabled: true,
    isInbox: false,
    isInboxOwner: false,
  }), false);
  assert.equal(boardMembershipAllowsPermission({
    hasGlobalPermission: true,
    hasWorkspacePermission: true,
    hasDirectBoardMembership: false,
    isWorkspaceBoard: true,
    workspacesEnabled: true,
    isInbox: false,
    isInboxOwner: false,
  }), true);
  assert.equal(boardMembershipAllowsPermission({
    hasGlobalPermission: true,
    hasWorkspacePermission: true,
    hasDirectBoardMembership: true,
    isWorkspaceBoard: true,
    workspacesEnabled: false,
    isInbox: false,
    isInboxOwner: false,
  }), false);
  assert.equal(boardMembershipAllowsPermission({
    hasGlobalPermission: true,
    hasWorkspacePermission: false,
    hasDirectBoardMembership: true,
    isWorkspaceBoard: true,
    workspacesEnabled: false,
    isInbox: false,
    isInboxOwner: false,
  }), false);
  assert.equal(boardMembershipAllowsPermission({
    hasGlobalPermission: true,
    hasWorkspacePermission: false,
    hasDirectBoardMembership: true,
    isWorkspaceBoard: false,
    workspacesEnabled: true,
    isInbox: true,
    isInboxOwner: false,
  }), false);
  assert.equal(boardMembershipAllowsPermission({
    hasGlobalPermission: true,
    hasWorkspacePermission: false,
    hasDirectBoardMembership: true,
    isWorkspaceBoard: false,
    workspacesEnabled: true,
    isInbox: true,
    isInboxOwner: true,
  }), true);
});
