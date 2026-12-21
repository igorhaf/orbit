import type { BoardSharingState } from '../domain/board-sharing';

export type BoardAccount = { id: string; name: string; email: string };
export type BoardMembershipInviteResult =
  | { ok: true; added: boolean; member: BoardAccount & { role: string } }
  | { ok: false; status: number; message: string };
export type BoardMembershipRemovalResult =
  | { ok: true; removed: true; accessRemains: boolean }
  | { ok: false; status: number; message: string };

export interface BoardMembershipTransaction {
  lockBoard(boardId: string): Promise<BoardSharingState | undefined>;
  findActiveAccounts(email: string): Promise<BoardAccount[]>;
  findRootFlag(accountId: string): Promise<boolean | undefined>;
  authorizedRole(boardId: string, accountId: string): Promise<string | undefined>;
  hasDirectMembership(boardId: string, accountId: string): Promise<boolean>;
  insertDirectMembership(boardId: string, accountId: string): Promise<boolean>;
  deleteDirectMembership(boardId: string, accountId: string): Promise<boolean>;
}

export interface BoardMembershipStore {
  transaction<T>(operation: (tx: BoardMembershipTransaction) => Promise<T>): Promise<T>;
}

export interface BoardMembershipAuthorization {
  canManage(boardId: string, actorId: string, allowClosed: boolean): Promise<boolean>;
  canReadBoard(userId: string): Promise<boolean>;
  record(actorId: string, boardId: string, kind: 'member_added' | 'member_removed'): Promise<void>;
}
