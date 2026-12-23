---
id: orbit-board-operations
name: Orbit board operations
permissions: [filesystem.read, process.execute]
---

Use this skill for board/card planning or API work. Read live board, list, card,
and permission state before mutation; do not infer IDs or names from another
board. A card has no `board_id`: resolve its board through its current list.
Before moving cards, use an active target list and confirm `archived_at IS NULL`.

For planning API calls, `POST /lists/:listId/cards` accepts only `title`,
`position`, and `card_type_id`; set description with `PATCH /cards/:id`. Bulk
moves use `POST /cards/move` with `card_ids`, `list_id`, and optional `position`.
Archive a temporary card before deleting it. Resolve cross-board context through
an authorized reference; the contexts endpoint accepts cards from the same
board only.

Validate IDs and response shapes before dependent writes. If a request fails,
read back current state before retrying. Confirm every mutation through the
same authorized API. Use the exact stored list title and board ID, including
accents. Validate a script with `node --check` before it can mutate a board.
When a helper returns a card, require a string `id` and record it before
building URLs or making dependent writes. Use valid synthetic UUIDs in
UUID-validated tests.
