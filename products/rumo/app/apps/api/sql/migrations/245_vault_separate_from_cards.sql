-- Cofre stores credentials, never cards. Keep cards intact and detach legacy links.
UPDATE vault_items SET card_id=NULL WHERE card_id IS NOT NULL;
