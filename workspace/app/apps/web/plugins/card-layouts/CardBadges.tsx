import type {Card, Label} from '@/lib/api-contract';
import {labelColors} from '@/lib/view-helpers';

const codexLabels = new Map([
  ['blue/Codex · Alterado', 'Editado pelo Codex'],
  ['blue/Codex · Novo card', 'Criado pelo Codex'],
  ['blue/Codex · Reconciliado', 'Conciliado pelo Codex'],
  ['red/Codex · Arquivado', 'Arquivado pelo Codex'],
  ['green/Codex · Mantido', 'Sem alterações pelo Codex'],
]);
const colors = new Map(Object.entries({
  green:'verde', yellow:'amarela', orange:'laranja', red:'vermelha', purple:'roxa',
  blue:'azul', pink:'rosa', teal:'turquesa', lime:'verde-limão', gray:'cinza',
}));

// Only the presentation changes. The editor and filters still use the stored label ID.
export function labelCaption({name, color}: Pick<Label,'name'|'color'>) {
  if (name.trim()) return codexLabels.get(`${color}/${name}`) ?? name;
  const [base, tone] = color.split('_');
  const hue = colors.get(base);
  if (!hue) return 'Etiqueta sem nome';
  return `Etiqueta ${hue}${tone === 'light' ? ' clara' : tone === 'dark' ? ' escura' : ''}`;
}

export function CardLabel({label}: {label: Label}) {
  const [hue] = label.color.split('_');
  const tint = labelColors[hue + '_light'] ?? labelColors.none;
  return <span title={label.name || undefined}
    className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-xs font-semibold leading-4"
    style={{background:tint,color:'#172b4d'}}>
    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full ring-1 ring-black/20" style={{background:labelColors[label.color] || labelColors.none}}/>
    <span className="min-w-0 [overflow-wrap:anywhere]">{labelCaption(label)}</span>
  </span>;
}

type BadgeProps = {
  badges: Card['plugin_badges'];
  architecture?: Card['architecture_badges'];
  detailed?: boolean;
};

export function CardBadges({badges,architecture,detailed=false}: BadgeProps) {
  if (!badges?.length && !architecture?.length) return null;
  return <span className="flex min-w-0 flex-col gap-1.5 [overflow-wrap:anywhere]">
    {Boolean(badges?.length) && <span className="flex flex-wrap gap-1">
      {badges?.map(badge=><span key={badge.pluginId+badge.field} className={'rounded px-2 py-0.5 text-xs font-semibold '+(badge.color==='purple'?'bg-purple-100 text-purple-900':badge.color==='blue'?'bg-blue-100 text-blue-900':'bg-gray-100 text-gray-800')}>{badge.label}</span>)}
    </span>}
    {Boolean(architecture?.length) && <span className="flex flex-wrap items-baseline gap-1 text-xs leading-4">
      <span className="font-medium text-[#44546f]">{detailed ? 'Componentes afetados' : 'Afeta'}</span>
      {architecture?.map(badge=><span key={badge.id} title={badge.label}
        className="max-w-full rounded-md bg-violet-100 px-1.5 py-0.5 font-medium text-violet-950">
        {detailed ? badge.label : badge.label.replace(/^(?:Subplugin|Plugin) · /,'')}
      </span>)}
    </span>}
  </span>;
}
