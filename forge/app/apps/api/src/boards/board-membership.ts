import { BoardMembership } from '../application/board-membership';
import { PostgresBoardMembershipStore, type BoardMembershipDatabase } from '../infrastructure/board-membership-store';
import type { BoardMembershipAuthorization } from '../ports/board-membership';

export type { BoardMembershipDatabase } from '../infrastructure/board-membership-store';
export type { BoardMembershipInviteResult, BoardMembershipRemovalResult } from '../ports/board-membership';
export type BoardMembershipHost = BoardMembershipAuthorization & { db: BoardMembershipDatabase };

/** Composes the shared membership use case with the runtime's PostgreSQL and authorization services. */
export class BoardMembershipService extends BoardMembership {
  constructor(host: BoardMembershipHost) {
    super(new PostgresBoardMembershipStore(host.db), host);
  }
}
