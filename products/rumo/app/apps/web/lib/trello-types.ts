export type TrelloBoardOption = { id: string; name: string; url: string | null };
export type TrelloConnection = { id: string; trello_board_id: string; trello_board_name: string; enabled: boolean; last_synced_at: string | null; last_error: string | null; created_at: string };
export type TrelloListOption = { connection_id: string; trello_board_name: string; mapped_list_id: string | null; lists: Array<{ id: string; name: string }> };
