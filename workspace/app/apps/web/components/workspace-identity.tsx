'use client';

import * as React from 'react';
import type { Card } from '@/lib/api-contract';

type Reference = Pick<Card,'card_code'|'project_code'|'execution_code'|'latest_commit'|'card_revision'>;

export function WorkspaceIdentity({card,compact=false}:{card:Reference;compact?:boolean}) {
  const [notice,setNotice]=React.useState('');
  if(!card.card_code)return null;
  if(compact)return <div className="flex flex-wrap items-center gap-x-2 gap-y-1 break-all font-mono text-xs text-[#626f86]">
    <span title={card.card_code}>{card.card_code.replace(/^.+-(CARD-\d+)$/, '$1')}</span>
    {card.card_revision && <span>V{String(card.card_revision).padStart(3,'0')}</span>}
    {card.execution_code && <span title={card.execution_code}>{card.execution_code.replace(/^.+-(RUN-\d+)$/, '$1')}</span>}
    {card.latest_commit && <span title={card.latest_commit}>{card.latest_commit.slice(0,8)}</span>}
  </div>;
  const refs=[card.project_code,card.card_code,card.execution_code,card.latest_commit];
  async function copy(value:string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice('Identificador copiado');
    } catch {
      setNotice('Selecione e copie o identificador');
    }
  }
  return <div className="flex flex-wrap gap-x-2 gap-y-1 break-all text-xs text-[#44546f] dark:text-[#c4bce0]">
    {refs.map(value=>{
      if(!value)return null;
      const label=value===card.latest_commit ? value.slice(0,8) : value;
      return <button type="button" key={value} title={value} aria-label={`Copiar ${value}`}
        className="select-text underline" onClick={()=>void copy(value)}>{label}</button>;
    })}
    {card.card_revision && <span>V{String(card.card_revision).padStart(3,'0')}</span>}
    {notice && <span role="status">{notice}</span>}
  </div>;
}
