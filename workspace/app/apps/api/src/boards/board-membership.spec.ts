import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoardMembershipService } from './board-membership';

function fixture(options: { migrated?: boolean; existing?: boolean; direct?: boolean; read?: boolean; closed?: boolean; protectedBoard?: boolean; inbox?: boolean; root?: boolean; owner?: boolean; actor?: string; commitFailure?: boolean } = {}) {
  const state = { inserted: Boolean(options.direct), deleted: false, recorded: [] as string[], committed: false, rolledBack: false, connectCount: 0, sql: [] as string[] };
  const client = {
    async query(text: string) {
      state.sql.push(text);
      if (text === 'BEGIN') return { rows: [] };
      if (text === 'COMMIT') { if (options.commitFailure) throw new Error('commit failed'); state.committed = true; return { rows: [] }; }
      if (text === 'ROLLBACK') { state.rolledBack = true; state.inserted = false; return { rows: [] }; }
      if (text.includes('FROM boards b')) return { rows: options.closed || options.protectedBoard || options.inbox ? [{
        owner_id: options.owner ? 'target-user' : 'board-owner',
        closed_at: options.closed ? new Date() : null,
        is_collection: Boolean(options.protectedBoard), is_inbox: Boolean(options.inbox), record_scoped: false,
      }] : [{ owner_id: options.owner ? 'target-user' : 'board-owner',closed_at: null,is_collection: false,is_inbox: false,record_scoped: false }] };
      if (text.includes('DELETE FROM board_members')) { state.deleted = true; state.inserted = false; return { rows: [{ user_id: 'target-user' }] }; }
      if (text.includes('FROM users')) return { rows: [{ id: 'target-user', name: 'Pessoa convidada', email: 'target@example.test', is_root: Boolean(options.root) }] };
      if (text.includes('FROM board_members')) return { rows: state.inserted ? [{ role: 'member' }] : [] };
      if (text.includes('FROM authorized_board_members')) {
        const available = options.existing || (options.migrated && state.inserted);
        return { rows: available ? [{ role: 'member' }] : [] };
      }
      if (text.includes('INSERT INTO board_members')) { state.inserted = true; return { rows: [{ user_id: 'target-user' }] }; }
      return { rows: [] };
    },
    release() {},
  };
  const service = new BoardMembershipService({
    db: { pool: { async connect() { state.connectCount++; return client; } } },
    async canManage() { return true; },
    async canReadBoard() { return options.read !== false; },
    async record(_actor, _board, kind) { state.recorded.push(kind); },
  });
  return { service, state };
}

test('adds only an existing active board reader and records the board share', async () => {
  const { service, state } = fixture({ migrated: true });
  const result = await service.inviteExistingAccount('board', 'actor', ' Target@Example.Test ');
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.added, true);
    assert.equal(result.member.id, 'target-user');
  }
  assert.equal(state.inserted, true);
  assert.equal(state.committed, true);
  assert.deepEqual(state.recorded, ['member_added']);
  assert.ok(state.sql.some(sql => sql.includes('NOT disabled')));
});

test('does not grant access when the authorization migration is absent', async () => {
  const { service, state } = fixture();
  const result = await service.inviteExistingAccount('board', 'actor', 'target@example.test');
  assert.deepEqual(result, { ok: false, status: 503, message: 'A autorização de membros por quadro ainda não está disponível neste banco.' });
  assert.equal(state.inserted, false);
  assert.equal(state.committed, false);
  assert.equal(state.rolledBack, true);
  assert.deepEqual(state.recorded, []);
});

test('requires board read permission and refuses special or closed boards', async () => {
  const { service: noRead, state: noReadState } = fixture({ read: false });
  assert.equal((await noRead.inviteExistingAccount('board', 'actor', 'target@example.test')).ok, false);
  assert.equal(noReadState.rolledBack, true);
  assert.deepEqual(noReadState.recorded, []);

  for (const boardState of [{ closed: true }, { protectedBoard: true }, { inbox: true }]) {
    const { service, state } = fixture(boardState);
    assert.equal((await service.inviteExistingAccount('board', 'actor', 'target@example.test')).ok, false);
    assert.equal(state.rolledBack, true);
    assert.deepEqual(state.recorded, []);
  }
});

test('existing workspace member is idempotent and does not create a direct share', async () => {
  const { service, state } = fixture({ existing: true, migrated: true });
  const result = await service.inviteExistingAccount('board', 'actor', 'target@example.test');
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.added, false);
  assert.equal(state.sql.some(sql => sql.includes('INSERT INTO board_members')), false);
  assert.deepEqual(state.recorded, []);
});

test('invalid email is rejected before checking or connecting to a board', async () => {
  const { service, state } = fixture();
  const result = await service.inviteExistingAccount('board', 'actor', 'not-an-email');
  assert.equal(result.ok, false);
  assert.equal(state.connectCount, 0);
});

test('removes only a direct board share and reports inherited workspace access', async () => {
  const { service, state } = fixture({ direct: true });
  const result = await service.removeDirectMember('board', 'actor', 'target-user');
  assert.deepEqual(result, { ok: true, removed: true, accessRemains: false });
  assert.equal(state.deleted, true);
  assert.equal(state.committed, true);
  assert.deepEqual(state.recorded, ['member_removed']);

  const inherited = fixture({ existing: true });
  const denied = await inherited.service.removeDirectMember('board', 'actor', 'target-user');
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.status, 409);
  assert.equal(inherited.state.deleted, false);
  assert.equal(inherited.state.rolledBack, true);
});

test('does not remove the owner, ROOT, current actor, or protected board membership', async () => {
  for (const options of [{ owner: true }, { root: true }, { actor: 'target-user' }, { protectedBoard: true }, { inbox: true }]) {
    const { service, state } = fixture({ direct: true, ...options });
    const result = await service.removeDirectMember('board', options.actor || 'actor', 'target-user');
    assert.equal(result.ok, false);
    assert.equal(state.deleted, false);
    assert.equal(state.rolledBack, true);
  }
});

test('failed commit rolls back a new share and prevents the audit event', async () => {
  const { service, state } = fixture({ migrated: true, commitFailure: true });
  await assert.rejects(service.inviteExistingAccount('board', 'actor', 'target@example.test'), /commit failed/);
  assert.equal(state.rolledBack, true);
  assert.equal(state.inserted, false);
  assert.deepEqual(state.recorded, []);
});
