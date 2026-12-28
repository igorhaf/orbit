'use client';

import { useState } from 'react';
import { UserCheck } from 'lucide-react';
import type { Card } from '@/lib/api-contract';
import { assignCardsToInbox } from '@/lib/inbox';

export function AssignCardToMe({ card }: { card: Card }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function assign() {
    setBusy(true);
    setError('');
    try {
      await assignCardsToInbox([card]);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <span className="relative shrink-0">
      <button type="button" disabled={busy} onClick={assign} aria-label={`Atribuir ${card.title} a mim`}
        title="Atribuir a mim" className="flex min-h-11 min-w-11 items-center justify-center rounded hover:bg-[#e9eaed] disabled:opacity-40">
        <UserCheck size={17} />
      </button>
      {error && <span role="alert" className="absolute left-0 top-full z-30 w-56 max-w-[80vw] rounded border border-red-700 bg-white p-2 text-xs text-red-900">{error}</span>}
    </span>
  );
}
