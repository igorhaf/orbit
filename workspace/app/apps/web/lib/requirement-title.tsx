type RequirementTitleParts = {
  id: string;
  status: 'Observada' | 'Inferida';
  subject: string;
};

type RequirementListTitle = {
  heading: string;
  category: string;
};

export function parseRequirementTitle(title: string): RequirementTitleParts | null {
  const match = /^(RN-[A-Z0-9]+(?:-[A-Z0-9]+)*)\s*·\s*(Observada|Inferida)\s*·\s*(.+)$/.exec(title);
  if (!match) return null;
  return { id: match[1], status: match[2] as RequirementTitleParts['status'], subject: match[3] };
}

export function parseRequirementListTitle(title: string): RequirementListTitle | null {
  const observed = /^Regras observadas\s*·\s*(.+?)\s*·\s*\d+$/.exec(title);
  if (observed) return { heading: observed[1], category: 'Regras observadas' };

  const hypotheses = /^Hipóteses e lacunas\s*·\s*\d+\s*·\s*(.+)$/.exec(title);
  if (hypotheses) return { heading: 'Hipóteses', category: `Lacunas ${hypotheses[1].toLocaleLowerCase('pt-BR')}` };

  return null;
}

export function RequirementCardTitle({ title }: { title: string }) {
  const parts = parseRequirementTitle(title);
  if (!parts) return title;

  const statusStyle = parts.status === 'Observada'
    ? 'bg-[#dcfff1] text-[#216e4e]'
    : 'bg-[#fff7d6] text-[#7f5f01]';

  return <span className="block min-w-0" title={title}>
    <span className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${statusStyle}`}
        title={parts.status === 'Observada' ? 'A regra foi observada diretamente.' : 'A regra foi deduzida e precisa de confirmação.'}>
        {parts.status === 'Observada' ? 'Regra observada' : 'Regra inferida'}
      </span>
      <span className="max-w-full text-xs font-medium text-[#44546f]" title="Código da regra de negócio">{parts.id}</span>
    </span>
    <span className="line-clamp-4 text-sm font-medium leading-5 text-[#172b4d]">{parts.subject}</span>
  </span>;
}
