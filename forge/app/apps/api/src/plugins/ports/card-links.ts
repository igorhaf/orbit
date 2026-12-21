import type {CardDependencyKind,CardDependencyEdge} from '../card-dependency-graph';
export type LinkInput = { cardId: string; kind: CardDependencyKind };
export type LinkRow = { card_id: string; depends_on_card_id: string; kind: CardDependencyKind; captured_revision: number; current_revision: number };
export type SetRow = { revision: number };
export type CardRow = { id: string; card_revision: number };
export type ScopedCardRow = CardRow & { board_id: string };
export type HistoryRow = { revision: number; card_revision: number; links: (LinkInput & { capturedRevision: number })[]; updated_by: string | null; created_at: string };
export type DirectExecutionSnapshot = { revision: number; dependencyCount: number; contentHash: string };
export type ExecutionSnapshot = DirectExecutionSnapshot & { schemaVersion: 2; transitiveCount: number; transitiveHash: string };
export type LegacyExecutionSnapshot = DirectExecutionSnapshot & { schemaVersion: 1 };
export type ExecutionDependencyRow = {
  card_id: string; depends_on_card_id: string; kind: CardDependencyKind;
  captured_revision: number; current_revision: number;
};
export type SuccessionRow = { predecessor_id: string; successor_id: string; predecessor_revision: number;
  successor_revision: number; reason: string; created_at: string };
export type SuccessionInput = { successorCardId: string; expectedPredecessorRevision: number; expectedSuccessorRevision: number; reason: string };
export type Node = { id: string; board_id: string; card_revision: number; dependency_revision: number; project_environment_id: string | null };
export type Edge = { source: Node; target: Node; kind: CardDependencyKind; captured_revision: number };
export type GraphRow = { root: Node | null; edge: Edge | null };
export type Material = Node & { title: string; description: string; facet_revision: string | null; facet_hash: string | null; facet_content: Record<string, unknown> | null; last_run: Record<string, unknown> | null };

export type StoredEdge = Omit<ExecutionDependencyRow,'current_revision'>;
export type DirectLink = Omit<StoredEdge,'card_id'>;
export type ChainRow = Pick<SuccessionRow,'predecessor_id'|'successor_id'> & { reason:string|null };
export interface CardLinkHost {
  cardBoard(card:string, actor:string, options?:{allowArchivedHistory?:boolean}):Promise<string>;
  boardPermission(board:string, actor:string, permission:'boards.read'|'boards.write'):Promise<boolean>;
  boardChanged(board:string,event:string):void;
  audit(actor:string,event:string,card:string):Promise<unknown>;
  fail(message:string,status?:number):never;
  hidden(error:unknown):boolean;
  redact(text:string):string;
  safeBody(value:unknown):string;
}
export interface LinkReader {
  card(id:string):Promise<CardRow|null>;
  successions(id:string):Promise<SuccessionRow[]>;
  title(id:string):Promise<{title:string;card_revision:number}|null>;
  graph(id:string, revision:number, group:string|null):Promise<GraphRow[]>;
  materials(ids:string[],actor:string,project:string,group:string|null):Promise<Material[]>;
  revision(id:string):Promise<SetRow|null>;
  links(id:string):Promise<LinkRow[]>;
  scopedCards():Promise<ScopedCardRow[]>;
  edges():Promise<StoredEdge[]>;
  history(id:string):Promise<HistoryRow[]>;
  targets(id:string):Promise<{depends_on_card_id:string}[]>;
}
export interface LinkTransaction {
  lockDependencies():Promise<void>;
  lockSuccessions():Promise<void>;
  lockPair(ids:string[]):Promise<CardRow[]>;
  lineage(predecessor:string, successor:string):Promise<ChainRow[]>;
  append(predecessor:string, input:SuccessionInput, actor:string):Promise<void>;
  lockCard(id:string):Promise<CardRow|undefined>;
  revision(id:string,lock?:boolean):Promise<SetRow|undefined>;
  direct(id:string):Promise<Omit<LinkRow,'card_id'>[]>;
  recorded(id:string,revision:number):Promise<HistoryRow['links']|undefined>;
  closure(id:string):Promise<ExecutionDependencyRow[]>;
  current(ids:string[]):Promise<CardRow[]>;
  previous(id:string):Promise<DirectLink[]>;
  cards():Promise<CardRow[]>;
  edges():Promise<StoredEdge[]>;
  replace(id:string,actor:string,cardRevision:number,revision:number,edges:CardDependencyEdge[]):Promise<void>;
}
export interface LinkRepository<Client> extends LinkReader {
  transaction<T>(work:(tx:LinkTransaction)=>Promise<T>):Promise<T>;
  bind(client:Client):LinkTransaction;
}
