export type Input = Record<string, unknown>;
export type PlannerCard = {
  id: string;
  title: string;
  description: string;
  due_date: string | null;
  schedule_start_at: string | null;
  schedule_end_at: string | null;
  board_title: string;
  labels: string;
};

export type PlanningCard = PlannerCard & { project_id: string | null };
type Row = Record<string, unknown>;
export type ScheduledBlock = { starts_at: string; ends_at: string };
export interface PlannerStore {
  workspace(
    userId: string,
    boardId: string | null,
  ): Promise<{ cards: Row[]; plannerCards: (Row & { cards: { id: string }[] })[]; suggestions: Row[]; rules: Row[] }>;
  schedule(card: string, start: Date, end: Date): Promise<Row>;
  inbox(userId: string): Promise<{ id: string } | null>;
  insert(list: string, title: string, start: Date, end: Date): Promise<Row>;
  event(eventId: string, userId: string): Promise<Row | null>;
  link(eventId: string, cardId: string): Promise<unknown>;
  unlink(eventId: string, cardId: string, userId: string): Promise<unknown>;
  createRule(userId: string, body: string, proactive: boolean): Promise<Row | null>;
  updateRule(
    id: string,
    userId: string,
    body: string | null,
    enabled: boolean | null,
    proactive: boolean | null,
  ): Promise<Row | null>;
  deleteRule(id: string, userId: string): Promise<Row | null>;
  suggestion(id: string, userId: string): Promise<({ card_id: string } & ScheduledBlock) | null>;
  resolve(id: string, userId: string, status: 'accepted' | 'rejected'): Promise<unknown>;
  inputs(userId: string): Promise<{
    cards: PlanningCard[];
    blocks: ScheduledBlock[];
    rules: { body: string }[];
    aiSettings: { ai_default_model: string | null; ai_default_effort: string | null } | null;
  }>;
  suggest(userId: string, cardId: string, starts: Date, ends: Date, reason: string, mode: string): Promise<Row | null>;
  dailyUsers(): Promise<{ user_id: string }[]>;
}
export interface PlannerAccess {
  member(board: string, user: string): Promise<unknown>;
  cardBoard(card: string, user: string): Promise<unknown>;
}
export interface PlannerAI {
  complete(
    prompt: string,
    model: string,
    effort: string,
    context: { actorId: string; kind: 'planning'; title: string },
  ): Promise<string>;
}
export interface PlannerProjects {
  skillPrompt(id: string, user: string): Promise<{ text: string }>;
}
export type PlannerFailure = (message: string, status?: number, plain?: boolean) => never;
