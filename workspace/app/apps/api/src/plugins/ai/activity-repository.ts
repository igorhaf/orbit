import type {DatabasePort} from '../../database-port';
import type {AiActivityEvent} from './codex-provider';

export async function persistAiActivityEvent(db:Pick<DatabasePort,'query'>,event:AiActivityEvent):Promise<void>{
  const usage=event.providerUsage;
  await db.query(`INSERT INTO ai_activity_events
      (id,actor_id,kind,title,project_id,card_id,status,content,provider_input_tokens,provider_cached_input_tokens,provider_output_tokens,provider_total_tokens,budget_receipt)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb)
    ON CONFLICT(id) DO UPDATE SET status=EXCLUDED.status,content=COALESCE(EXCLUDED.content,ai_activity_events.content),
      provider_input_tokens=EXCLUDED.provider_input_tokens,provider_cached_input_tokens=EXCLUDED.provider_cached_input_tokens,
      provider_output_tokens=EXCLUDED.provider_output_tokens,provider_total_tokens=EXCLUDED.provider_total_tokens,
      budget_receipt=EXCLUDED.budget_receipt,updated_at=now()`,[
    event.id,event.actorId,event.kind,event.title,event.projectId||null,event.cardId||null,event.status,event.content||null,
    usage?.inputTokens??null,usage?.cachedInputTokens??null,usage?.outputTokens??null,usage?.totalTokens??null,
    event.budgetReceipt?JSON.stringify(event.budgetReceipt):null,
  ]);
}
