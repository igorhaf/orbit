import { allowsDirectBoardMembership, normalizedBoardMemberEmail } from '../domain/board-sharing';
import type { BoardMembershipAuthorization, BoardMembershipInviteResult, BoardMembershipRemovalResult, BoardMembershipStore } from '../ports/board-membership';

class MembershipAbort extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export class BoardMembership {
  constructor(private readonly store: BoardMembershipStore, private readonly authorization: BoardMembershipAuthorization) {}

  async inviteExistingAccount(boardId: string, actorId: string, rawEmail: unknown): Promise<BoardMembershipInviteResult> {
    const email = normalizedBoardMemberEmail(rawEmail);
    if (!email) return { ok: false, status: 400, message: 'Informe um e-mail válido.' };
    if (!await this.authorization.canManage(boardId, actorId, false))
      return { ok: false, status: 403, message: 'Sem permissão para compartilhar este quadro.' };

    let result: BoardMembershipInviteResult;
    try {
      result = await this.store.transaction<BoardMembershipInviteResult>(async tx => {
        const board = await tx.lockBoard(boardId);
        if (!board) throw new MembershipAbort(404, 'Quadro não encontrado.');
        if (board.closed) throw new MembershipAbort(409, 'Este quadro está fechado. Reabra-o para compartilhar.');
        if (!allowsDirectBoardMembership(board))
          throw new MembershipAbort(409, 'Este tipo de quadro não aceita membros diretos.');

        const matches = await tx.findActiveAccounts(email);
        if (!matches.length) throw new MembershipAbort(404, 'Não foi encontrada uma conta ativa com esse e-mail.');
        if (matches.length !== 1) throw new MembershipAbort(409, 'O e-mail corresponde a mais de uma conta ativa.');
        const target = matches[0];
        if (target.id === actorId) throw new MembershipAbort(409, 'Você já tem acesso a este quadro.');
        if (!await this.authorization.canReadBoard(target.id))
          throw new MembershipAbort(403, 'A conta precisa ter a permissão geral de leitura de quadros antes de ser compartilhada.');

        const existingRole = await tx.authorizedRole(boardId, target.id);
        if (existingRole !== undefined) return { ok: true, added: false, member: { ...target, role: existingRole } };

        const added = await tx.insertDirectMembership(boardId, target.id);
        const role = await tx.authorizedRole(boardId, target.id);
        if (role === undefined) throw new MembershipAbort(503, 'A autorização de membros por quadro ainda não está disponível neste banco.');
        return { ok: true, added, member: { ...target, role } };
      });
    } catch (error) {
      if (error instanceof MembershipAbort) return { ok: false, status: error.status, message: error.message };
      throw error;
    }

    if (result.ok && result.added) await this.authorization.record(actorId, boardId, 'member_added');
    return result;
  }

  async removeDirectMember(boardId: string, actorId: string, targetId: string): Promise<BoardMembershipRemovalResult> {
    if (!await this.authorization.canManage(boardId, actorId, true))
      return { ok: false, status: 403, message: 'Sem permissão para gerenciar este quadro.' };

    let result: BoardMembershipRemovalResult;
    try {
      result = await this.store.transaction<BoardMembershipRemovalResult>(async tx => {
        const board = await tx.lockBoard(boardId);
        if (!board) throw new MembershipAbort(404, 'Quadro não encontrado.');
        if (!allowsDirectBoardMembership(board))
          throw new MembershipAbort(409, 'Este tipo de quadro não aceita membros diretos.');
        if (board.ownerId === targetId || actorId === targetId)
          throw new MembershipAbort(409, 'O proprietário e o usuário atual não podem ser removidos por este fluxo.');

        const root = await tx.findRootFlag(targetId);
        if (root === undefined) throw new MembershipAbort(404, 'Conta não encontrada.');
        if (root) throw new MembershipAbort(409, 'O acesso ROOT não é gerenciado por compartilhamentos de quadro.');

        if (!await tx.hasDirectMembership(boardId, targetId)) {
          const inherited = await tx.authorizedRole(boardId, targetId);
          if (inherited !== undefined) throw new MembershipAbort(409, 'O acesso desta pessoa vem do workspace e não foi alterado.');
          throw new MembershipAbort(404, 'Compartilhamento direto não encontrado.');
        }

        if (!await tx.deleteDirectMembership(boardId, targetId))
          throw new MembershipAbort(409, 'O compartilhamento mudou; atualize o quadro e tente novamente.');
        const remaining = await tx.authorizedRole(boardId, targetId);
        return { ok: true, removed: true, accessRemains: remaining !== undefined };
      });
    } catch (error) {
      if (error instanceof MembershipAbort) return { ok: false, status: error.status, message: error.message };
      throw error;
    }

    if (result.ok) await this.authorization.record(actorId, boardId, 'member_removed');
    return result;
  }
}
