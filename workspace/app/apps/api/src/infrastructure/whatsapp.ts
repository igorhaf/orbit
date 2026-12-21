import type { DatabasePort } from '../database-port';
import type { WhatsAppStore, InboxItem, Reminder } from '../ports/whatsapp';
export class PostgresWhatsAppStore implements WhatsAppStore {
  constructor(private db: DatabasePort) {}
  configuration() {
    return this.db.one<{ owner_id: string; encrypted_configuration: string }>(
      'SELECT owner_id,encrypted_configuration FROM meta_whatsapp_configuration WHERE id=true',
    );
  }
  async save(actor: string, sealed: string) {
    return Boolean(
      await this.db.one(
        `INSERT INTO meta_whatsapp_configuration(id,owner_id,encrypted_configuration) VALUES(true,$1,$2)
 ON CONFLICT(id) DO UPDATE SET encrypted_configuration=EXCLUDED.encrypted_configuration,updated_at=now()
 WHERE meta_whatsapp_configuration.owner_id=EXCLUDED.owner_id RETURNING id`,
        [actor, sealed],
      ),
    );
  }
  async enqueue(item: InboxItem, receivedAt: string) {
    return Boolean(
      await this.db.one(
        `WITH inserted AS (
 INSERT INTO meta_whatsapp_inbox(message_id,sender_phone,user_id,list_id,message_text,received_at)
 VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(message_id) DO NOTHING RETURNING *
 ) INSERT INTO meta_whatsapp_conversation(sender_phone,user_id,role,content,created_at)
 SELECT sender_phone,user_id,'user',message_text,received_at FROM inserted RETURNING id`,
        [item.message_id, item.sender_phone, item.user_id, item.list_id, item.message_text, receivedAt],
      ),
    );
  }
  async claim() {
    return (
      (await this.db
        .one<InboxItem>(`UPDATE meta_whatsapp_inbox SET state='processing',attempts=attempts+1,updated_at=now()
 WHERE message_id=(SELECT message_id FROM meta_whatsapp_inbox WHERE state='pending' ORDER BY received_at,message_id FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`)) ??
      undefined
    );
  }
  due() {
    return this.db
      .query<Reminder>(`WITH due AS (SELECT id FROM meta_whatsapp_reminders WHERE state='pending' AND due_at<=now() ORDER BY due_at,id FOR UPDATE SKIP LOCKED LIMIT 10),
 claimed AS (UPDATE meta_whatsapp_reminders r SET state='sending' FROM due WHERE r.id=due.id RETURNING r.*)
 SELECT id,recipient_phone,reminder_text FROM claimed ORDER BY due_at,id`);
  }
  recover() {
    return this.db.query(
      "UPDATE meta_whatsapp_inbox SET state='failed',updated_at=now() WHERE state='processing'; UPDATE meta_whatsapp_reminders SET state='failed' WHERE state='sending'",
    );
  }
  cleanup() {
    return this.db.query(
      "DELETE FROM meta_whatsapp_conversation WHERE created_at < now()-interval '90 days'; DELETE FROM meta_whatsapp_inbox WHERE received_at < now()-interval '90 days' AND state IN ('processed','failed')",
    );
  }
  async options(actor: string) {
    return this.db.query<{ id: string; title: string; board_id: string; board_title: string }>(
      `SELECT l.id,l.title,l.board_id,b.title AS board_title FROM lists l JOIN boards b ON b.id=l.board_id JOIN authorized_board_members m ON m.board_id=b.id AND m.user_id=$1 WHERE l.archived_at IS NULL AND b.closed_at IS NULL AND m.role IN ('owner','admin','member') ORDER BY b.title,l.position`,
      [actor],
    );
  }
  list(id: string) {
    return this.db.one<{ board_id: string }>('SELECT board_id FROM lists WHERE id=$1 AND archived_at IS NULL', [id]);
  }
  expire() {
    return this.db.query(
      "UPDATE meta_whatsapp_inbox SET state='failed',updated_at=now() WHERE state='pending' AND received_at<now()-interval '10 minutes'",
    );
  }
  fail(id: string) {
    return this.db.query("UPDATE meta_whatsapp_inbox SET state='failed',updated_at=now() WHERE message_id=$1", [id]);
  }
  history(phone: string, user: string) {
    return this.db.query<{ role: string; content: string }>(
      'SELECT role,content FROM meta_whatsapp_conversation WHERE sender_phone=$1 AND user_id=$2 ORDER BY created_at DESC LIMIT 12',
      [phone, user],
    );
  }
  board(id: string) {
    return this.db.one<{ board_id: string }>(
      'SELECT l.board_id FROM lists l JOIN boards b ON b.id=l.board_id WHERE l.id=$1 AND l.archived_at IS NULL AND b.closed_at IS NULL',
      [id],
    );
  }
  remind(item: InboxItem, card: string, title: string, date: string) {
    return this.db.query(
      'INSERT INTO meta_whatsapp_reminders(recipient_phone,user_id,list_id,card_id,reminder_text,due_at) VALUES($1,$2,$3,$4,$5,$6)',
      [item.sender_phone, item.user_id, item.list_id, card, title, date],
    );
  }
  record(phone: string, user: string, text: string) {
    return this.db.query(
      "INSERT INTO meta_whatsapp_conversation(sender_phone,user_id,role,content) VALUES($1,$2,'assistant',$3)",
      [phone, user, text],
    );
  }
  finish(id: string) {
    return this.db.query("UPDATE meta_whatsapp_inbox SET state='processed',updated_at=now() WHERE message_id=$1", [id]);
  }
  last(phone: string, user: string) {
    return this.db.one<{ created_at: Date }>(
      "SELECT created_at FROM meta_whatsapp_conversation WHERE sender_phone=$1 AND user_id=$2 AND role='user' ORDER BY created_at DESC LIMIT 1",
      [phone, user],
    );
  }
  sent(id: string, message: string | null) {
    return this.db.query("UPDATE meta_whatsapp_reminders SET state='sent',message_id=$2,sent_at=now() WHERE id=$1", [
      id,
      message,
    ]);
  }
  failedReminder(id: string) {
    return this.db.query("UPDATE meta_whatsapp_reminders SET state='failed' WHERE id=$1", [id]);
  }
}
