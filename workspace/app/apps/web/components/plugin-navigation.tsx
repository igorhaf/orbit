'use client';
import {useEffect,useRef,useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import {Activity,BookOpen,Boxes,CalendarCheck,CalendarClock,CalendarDays,ChevronDown,Circle,ClipboardList,Contact,FileText,Files,FolderKanban,LayoutDashboard,ListFilter,Mail,MessagesSquare,PanelsTopLeft,Settings,ShieldCheck,SquareKanban,Stethoscope,UserRound,UsersRound,Wallet,Workflow,type LucideIcon} from 'lucide-react';
import type {NavigationMenu,PluginNavigationLink} from '@/lib/plugin-navigation';

type Props={menus:NavigationMenu[];standalone:PluginNavigationLink[];mobile?:boolean;onNavigate?:()=>void};
const icons={activity:Activity,'book-open':BookOpen,boxes:Boxes,'calendar-check':CalendarCheck,'calendar-clock':CalendarClock,'calendar-days':CalendarDays,circle:Circle,'clipboard-list':ClipboardList,contact:Contact,'file-text':FileText,files:Files,'folder-kanban':FolderKanban,'layout-dashboard':LayoutDashboard,'list-filter':ListFilter,mail:Mail,'messages-square':MessagesSquare,'panels-top-left':PanelsTopLeft,settings:Settings,'shield-check':ShieldCheck,'square-kanban':SquareKanban,stethoscope:Stethoscope,'user-round':UserRound,'users-round':UsersRound,wallet:Wallet,workflow:Workflow} satisfies Record<NonNullable<PluginNavigationLink['icon']>,LucideIcon>;
const iconRules:Array<[RegExp,NonNullable<PluginNavigationLink['icon']>]>= [
 [/atendimento|care|appointment|agendamento|consulta|agenda|calendar/i,'calendar-days'],[/availability|disponib|schedule|bloqueio/i,'calendar-clock'],[/operation|operacao|operations|rotina/i,'activity'],[/cadastro|catalog|administrative|admin/i,'clipboard-list'],
 [/insurance|conv[eê]nio|coverage|cobertura|planos/i,'shield-check'],[/patient|prontu|record|paciente/i,'file-text'],[/specialty|specialties|especialidade|clinica|medical|stethoscope/i,'stethoscope'],[/procedimento|service_catalog|servico|services/i,'activity'],[/team|equipe|professional|profissional|contact|contato|member|accreditor|acreditadora/i,'users-round'],[/finance|financeiro|payment|billing/i,'wallet'],[/inventory|estoque|stock|product|produto/i,'boxes'],[/report|painel|dashboard|metric|indicador/i,'layout-dashboard'],[/portal|site|page|cms|content|publica/i,'panels-top-left'],[/message|comunica|email|mail/i,'messages-square'],[/workflow|process|curso|assessment|avali|triagem|acredit|casework/i,'workflow'],[/template|modelo|formul[aá]rio/i,'files'],[/setting|config|preference|manage|admin|cadastro|registro|catalog/i,'clipboard-list'],[/access|permission|rbac|security|auth|privacy|privacidade/i,'shield-check'],[/document|arquivo|file/i,'files'],[/group|grupo|board|quadro|card/i,'square-kanban'],[/learning|aprendiz|course|curso|guide|guia/i,'book-open'],
];
function iconFor(value:PluginNavigationLink|string){
 if(typeof value!=='string'&&value.icon&&Object.hasOwn(icons,value.icon))return icons[value.icon];
 const source=typeof value==='string'?value:`${value.id} ${value.label} ${value.href}`;
 return icons[iconRules.find(([pattern])=>pattern.test(source))?.[1]||'circle'];
}
export function PluginNavigation({menus,standalone,mobile=false,onNavigate}:Props){
 const router=useRouter(),pathname=usePathname();const [open,setOpen]=useState<string|null>(null);const [alignRight,setAlignRight]=useState(false);const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(null)};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){const trigger=root.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]');setOpen(null);trigger?.focus()}};
  document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)};
 },[]);
 const navigate=(href:string)=>{setOpen(null);onNavigate?.();router.push(href)};
 const link=(item:PluginNavigationLink)=>{const Icon=iconFor(item);return <button key={item.id} type="button" aria-current={pathname===item.href?'page':undefined} onClick={()=>navigate(item.href)} className={`flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[#f1f2f4] focus-visible:outline-2 focus-visible:outline-[#0c66e4] ${pathname===item.href?'border border-[#0c66e4] bg-[#e9f2ff] font-semibold text-[#0c66e4]':''}`}><Icon size={17} className="shrink-0 text-[#626f86]" aria-hidden="true"/><span className="break-words">{item.label}</span></button>};
 const sections=(menu:NavigationMenu)=><>{menu.sections.map(section=><section key={section.id} className="min-w-0">{section.label&&<h3 className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-[#626f86]">{section.label}</h3>}{section.links.map(link)}</section>)}</>;
 return <div ref={root} className={mobile?'col-span-full min-w-0 border-t border-[#dfe1e6] pt-2':'flex min-w-0 items-center gap-1'}>
  {standalone.map(item=>{const Icon=iconFor(item);return mobile?link(item):<button type="button" key={item.id} onClick={()=>navigate(item.href)} aria-current={pathname===item.href?'page':undefined} className="flex min-h-11 items-center gap-2 whitespace-nowrap rounded px-3 py-2 text-sm font-semibold hover:bg-[#f1f2f4]"><Icon size={17} className="shrink-0 text-[#626f86]" aria-hidden="true"/>{item.label}</button>})}
  {menus.map(menu=>{const Icon=iconFor(menu.label);return mobile?<section key={menu.id} aria-label={menu.label} className="mb-2"><h2 className="flex items-center gap-2 px-3 py-2 font-bold"><Icon size={17} className="shrink-0 text-[#626f86]" aria-hidden="true"/>{menu.label}</h2><div className="grid gap-2 sm:grid-cols-2">{sections(menu)}</div></section>:<div key={menu.id} className="relative">
   <button type="button" aria-expanded={open===menu.id} aria-controls={`plugin-nav-${menu.id}`} onClick={event=>{if(open===menu.id){setOpen(null);return}const rect=event.currentTarget.getBoundingClientRect();const panelWidth=Math.min(608,window.innerWidth-32);setAlignRight(rect.left+panelWidth>window.innerWidth-16);setOpen(menu.id)}} className="flex min-h-11 items-center gap-2 whitespace-nowrap rounded px-3 py-2 text-sm font-semibold hover:bg-[#f1f2f4]"><Icon size={17} className="shrink-0 text-[#626f86]" aria-hidden="true"/>{menu.label}<ChevronDown size={14}/></button>
   {open===menu.id&&<nav id={`plugin-nav-${menu.id}`} aria-label={menu.label} className={`absolute ${alignRight?'right-0':'left-0'} top-full z-[60] mt-1 grid max-h-[70dvh] w-[min(38rem,calc(100vw-2rem))] grid-cols-1 gap-3 overflow-y-auto rounded-xl border border-[#dfe1e6] bg-white p-3 shadow-dialog sm:grid-cols-2`}>{sections(menu)}</nav>}
  </div>})}
 </div>;
}
