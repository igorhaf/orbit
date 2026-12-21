export type BoardSharingState = {
  ownerId: string;
  closed: boolean;
  collection: boolean;
  inbox: boolean;
  recordScoped: boolean;
};

export function normalizedBoardMemberEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().normalize('NFKC').toLowerCase();
  if (email.length > 320 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) return null;
  return email;
}

export function allowsDirectBoardMembership(board: BoardSharingState): boolean {
  return !board.collection && !board.inbox && !board.recordScoped;
}
