'use client';
import {WorkspaceIdentity} from '@/components/workspace-identity';
import {RecordBoardModels} from '@/plugins/record-cards/RecordBoardModels';
import {RecordBoardContext} from '@/plugins/record-cards/RecordBoardContext';
import {InboxDropTarget} from '@/components/inbox-drag';
import {assignCardsToInbox} from '@/lib/inbox';
import {BoardPromotion} from '@/plugins/project-boards/BoardPromotion';
import {CardBadges, CardLabel} from '@/plugins/card-layouts/CardBadges';
import { CardActivityIndicator } from '@/components/card-execution';
import { Fragment, use, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { DndContext, DragEndEvent, DragOverlay, MouseSensor, TouchSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, horizontalListSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Link2, Star, Plus, X, Search, SlidersHorizontal, MoreHorizontal, CheckSquare, AlignLeft, MessageSquare, Pencil, ChevronLeft, Archive, Trash2, Play, MoveRight } from 'lucide-react';
import { api, send } from '@/lib/api-client';
import type { Board, List, Card, CustomField, User } from '@/lib/api-contract';
import {
  getToken,
  orbitSocketAuth,
  watchOrbitProfileSimulation,
  clearSession,
  setUser as cacheUser,
} from '@/lib/session';
import { boardColors, cardUrl } from '@/lib/view-helpers';
import { AppHeader, Avatar, CreateBoardModal, Modal, WorkspaceSidebar, useConfirmModal } from '@/components/ui';
import { BoardEnvironments } from '@/plugins/project-boards/BoardEnvironments';
import { remember } from '@/lib/history';
import { linkPreview, loadBoardPageData } from '@/lib/board-page-flow';
import { boardCollisionDetection, boardDragAccessibility } from '@/lib/board-drag';
import { planCardMove } from '@/lib/card-move';
import { CardDialog } from '@/components/card-dialog';
import { DevelopmentHistory } from '@/components/prompt-execution';
import { BoardTools } from '@/components/board-tools';
import { BoardList, ArchivedLists } from '@/components/board-list';
import { BulkCardActions } from '@/components/bulk-card-actions';
import { CardOperations } from '@/components/card-operations';
import { io } from 'socket.io-client';
import {BoardViewRenderer,BoardViewSelector,supportedBoardViews} from '@/plugins/board-views/BoardViewRenderer';
import type {BoardViewState,SavedBoardFilter} from '@/plugins/board-views/contract';
import {RequirementCardTitle} from '@/lib/requirement-title';

const gastroRequirementsBoard='6f858652-d753-4819-88a6-f3165dc6e8ad';
const gastroComponentColumns=[['prontuario','Prontuário'],['agenda','Agenda e consultas'],['cadastros','Pacientes e cadastros'],['unidades','Unidades e grupos'],['equipe','Profissionais e equipe'],['acessos','Perfis e permissões'],['modelos-documentais','Modelos e documentos'],['comunicacao','Comunicação'],['gestao-financeira','Gestão financeira'],['estoque','Estoque'],['relatorios','Relatórios']] as const;
type ArchivedCardPreview={id:string;title:string;description:string;card_revision:number;archived_at:string;list_title:string;board_id:string;board_title:string;labels:Array<{name:string;color:string}>};

function CardFace({card,fields=[],onClick,onMirrorToggle,onTitleChange,onContextAction,selected=false,renameSelected=false,onRenameSelect,dragging=false}: {card:Card;listColor?:string|null;fields?:CustomField[];onClick:(event:React.MouseEvent)=>void;onMirrorToggle?:(card:Card)=>void;onTitleChange?:(card:Card)=>void;onContextAction?:(action:'edit'|'archive'|'delete'|'execute'|'move',card:Card)=>void;selected?:boolean;renameSelected?:boolean;onRenameSelect?:(card:Card)=>void;dragging?:boolean}) {
  const [editingTitle,setEditingTitle]=useState(false);
  const [title,setTitle]=useState(card.title);
  const [locallyRenameSelected,setLocallyRenameSelected]=useState(false);
  const [contextOpen,setContextOpen]=useState(false);
  const [contextPosition,setContextPosition]=useState<{top:number;left:number}|null>(null);
  const [contextAnchor,setContextAnchor]=useState<{x:number;y:number}|null>(null);
  const contextButton=useRef<HTMLButtonElement>(null);
  const contextMenu=useRef<HTMLDivElement>(null);
  const contextInitialFocus=useRef<"first"|"last">("first");
  const titleInput=useRef<HTMLInputElement>(null);
  const isCardControl=(target:EventTarget|null)=>{
    if(!(target instanceof Element))return false;
    const card=target.closest('.kanban-card');
    const control=target.closest('button,input,textarea,select,a,[role="button"]');
    return Boolean(card&&control&&card.contains(control));
  };
  useEffect(()=>{if(editingTitle)titleInput.current?.select()},[editingTitle]);
  useEffect(()=>{const select=(event:Event)=>setLocallyRenameSelected((event as CustomEvent<string>).detail===card.id);window.addEventListener('card:rename-select',select);return()=>window.removeEventListener('card:rename-select',select)},[card.id]);
  useEffect(()=>{const edit=(event:Event)=>{if((event as CustomEvent<string>).detail!==card.id)return;setTitle(card.title);setEditingTitle(true)};window.addEventListener('card:edit-title',edit);return()=>window.removeEventListener('card:edit-title',edit)},[card.id,card.title]);
  useEffect(()=>{
    if(!contextOpen)return;
    const items=contextMenu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
    if(items?.length){
      const target=contextInitialFocus.current==='last'?items[items.length-1]:items[0];
      requestAnimationFrame(()=>target?.focus());
      contextInitialFocus.current='first';
    }
    const close=(event:PointerEvent)=>{
      if(!contextButton.current?.contains(event.target as Node)&&!contextMenu.current?.contains(event.target as Node)){
        setContextOpen(false);
        setContextPosition(null);
        setContextAnchor(null);
      }
    };
    document.addEventListener('pointerdown',close);
    return()=>document.removeEventListener('pointerdown',close);
  },[contextOpen]);
  useLayoutEffect(()=>{
    if(!contextOpen||!contextAnchor||!contextMenu.current)return;
    const menu=contextMenu.current.getBoundingClientRect();
    const padding=8;
    const gap=4;
    const fitsBelow=contextAnchor.y+gap+menu.height<=window.innerHeight-padding;
    const top=fitsBelow?contextAnchor.y+gap:contextAnchor.y-gap-menu.height;
    const left=Math.min(Math.max(padding,contextAnchor.x+gap),window.innerWidth-padding-menu.width);
    setContextPosition({top:Math.max(padding,top),left});
  },[contextAnchor,contextOpen]);
  if(card.kind==='separator')return <div onClick={onClick} className={`my-2 flex items-center gap-2 px-2 text-[10px] font-bold uppercase tracking-widest text-[#44546f] ${selected?'rounded ring-2 ring-[#0c66e4]':''}`}><span className="h-px flex-1 bg-[#8590a2]"/>Separador<span className="h-px flex-1 bg-[#8590a2]"/></div>;
  if(card.kind==='board')return <button onClick={onClick} className={`w-full rounded-lg bg-[#172b4d] p-3 text-left text-sm font-bold text-white shadow-card hover:bg-[#25436f] ${selected?'ring-2 ring-[#0c66e4]':''}`}><span className="block text-[10px] font-normal uppercase tracking-wide text-white/70">Quadro vinculado</span>{card.target_board_title||card.title}</button>;
  if(card.kind==='link'){
    const preview=linkPreview(card.link_url||card.title);
    return <button onClick={onClick} className={`w-full overflow-hidden rounded-lg bg-white text-left shadow-card hover:ring-2 hover:ring-[#388bff] ${selected?'ring-2 ring-[#0c66e4]':''}`}>{preview.thumbnail&&<div className="h-28 bg-cover bg-center" style={{backgroundImage:`url("${preview.thumbnail}")`}}/>}<div className="p-3"><span className="block text-[10px] font-semibold uppercase text-[#626f86]">{preview.service} · Link externo</span><span className="mt-1 block truncate text-sm font-semibold text-[#0c66e4]">{preview.title}</span><span className="mt-1 block truncate text-[11px] text-[#626f86]">{preview.detail} ↗</span></div></button>;
  }
  function finishTitle(){setEditingTitle(false);if(title.trim()&&title.trim()!==card.title){if(onTitleChange)onTitleChange({...card,title:title.trim()});else void send(`/cards/${card.id}`,'PATCH',{title:title.trim()}).then(()=>window.dispatchEvent(new Event('data:changed'))).catch(()=>setTitle(card.title))}else setTitle(card.title)}
  return <div data-card-id={card.id} onKeyDown={event=>{if(event.key==='F2'&&!isCardControl(event.target)){event.preventDefault();window.dispatchEvent(new CustomEvent<string>('card:rename-select',{detail:card.id}));setTitle(card.title);setEditingTitle(true)}}} onClick={event=>{if(editingTitle||isCardControl(event.target))return;onClick(event)}} onDoubleClick={event=>{event.preventDefault();event.stopPropagation();window.dispatchEvent(new CustomEvent<string>('card:rename-select',{detail:card.id}));if(!dragging){onRenameSelect?.(card);setTitle(card.title);setEditingTitle(true)}}} className={`kanban-card group relative cursor-pointer overflow-visible rounded-lg bg-white shadow-card transition hover:ring-2 hover:ring-[#388bff] ${contextOpen?'z-[100]':''} ${selected||renameSelected||locallyRenameSelected?'ring-2 ring-[#0c66e4]':''} ${dragging?'rotate-2 shadow-xl':''}`}>
    <div className="space-y-2 px-3 py-3 [overflow-wrap:anywhere]">
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1 text-sm font-medium leading-5">{editingTitle?<input ref={titleInput} autoFocus value={title} maxLength={300} onChange={event=>setTitle(event.target.value)} onClick={event=>event.stopPropagation()} onDoubleClick={event=>event.stopPropagation()} onBlur={finishTitle} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur()}if(event.key==='Escape'){setTitle(card.title);setEditingTitle(false)}}} className="w-full rounded border border-[#388bff] px-1 outline-none" aria-label="Título do cartão"/>:<RequirementCardTitle title={card.title}/>}</div>
        <span className="-mr-1 -mt-1 flex shrink-0 items-start gap-1"><button ref={contextButton} type="button" aria-label="Ações do cartão" aria-haspopup="menu" aria-expanded={contextOpen} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();contextInitialFocus.current="first";const rect=event.currentTarget.getBoundingClientRect();setContextAnchor({x:rect.right,y:rect.bottom});setContextPosition({top:rect.bottom+4,left:rect.right+4});setContextOpen(true);return}if(event.key!=="ArrowDown"&&event.key!=="ArrowUp")return;event.preventDefault();contextInitialFocus.current=event.key==="ArrowUp"?"last":"first";const rect=event.currentTarget.getBoundingClientRect();setContextAnchor({x:rect.right,y:rect.bottom});setContextPosition({top:rect.bottom+4,left:rect.right+4});setContextOpen(true)}} onPointerDown={event=>event.stopPropagation()} onClick={event=>{event.stopPropagation();setContextAnchor({x:event.clientX,y:event.clientY});setContextPosition({top:event.clientY+4,left:event.clientX+4});setContextOpen(open=>!open)}} className="grid size-10 place-items-center rounded-lg text-[#44546f] hover:bg-[#e9eaed] focus-visible:outline-2 sm:size-8"><MoreHorizontal size={18}/></button>{contextOpen&&contextPosition&&<div ref={contextMenu} role="menu" aria-label="Ações do cartão" onKeyDown={event=>{const items=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));const current=items.indexOf(document.activeElement as HTMLButtonElement);if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();const delta=event.key==="ArrowDown"?1:-1;items[(current+delta+items.length)%items.length]?.focus()}else if(event.key==="Home"){event.preventDefault();items[0]?.focus()}else if(event.key==="End"){event.preventDefault();items[items.length-1]?.focus()}else if(event.key==="Escape"){event.preventDefault();setContextOpen(false);setContextPosition(null);setContextAnchor(null);contextButton.current?.focus()}else if(event.key==="Tab"){setContextOpen(false);setContextPosition(null);setContextAnchor(null)}}} style={{position:'fixed',top:contextPosition.top,left:contextPosition.left}} className="z-[200] w-48 rounded-md border border-[#dfe1e6] bg-white py-1 text-[#172b4d] shadow-lg" onPointerDown={event=>event.stopPropagation()} >{([{id:'edit',label:'Editar título',icon:Pencil},{id:'move',label:'Mover',icon:MoveRight},{id:'execute',label:'Executar',icon:Play},{id:'archive',label:'Arquivar',icon:Archive},{id:'delete',label:'Excluir permanentemente',icon:Trash2}] as const).map(item=>{const Icon=item.icon;return <button key={item.id} role="menuitem" type="button" onPointerDown={event=>event.stopPropagation()} onClick={event=>{event.stopPropagation();setContextOpen(false);setContextPosition(null);setContextAnchor(null);if(item.id==='edit'){setTitle(card.title);setEditingTitle(true)}else onContextAction?.(item.id,card)}} className={`flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-[#f1f2f4] ${item.id==='delete'?'text-[#ae2a19]':''}`}><Icon size={14}/>{item.label}</button>})}</div>}<CardActivityIndicator card={card}/></span></div>
      {(card.kind==='template'||card.kind==='mirror')&&<div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#626f86]"><span>{card.kind==='template'?'MODELO':card.mirror_expanded?`ESPELHO · ${card.source_board_title||'Quadro original'}`:'ESPELHO'}</span>{card.kind==='mirror'&&<button onClick={event=>{event.stopPropagation();onMirrorToggle?.(card)}} className="rounded bg-[#e9eaed] px-1.5 py-0.5 text-[#172b4d]">{card.mirror_expanded?'Recolher':'Expandir'}</button>}</div>}{(card.kind!=='mirror'||card.mirror_expanded)&&Boolean(card.labels?.length)&&<div className="mb-1 flex flex-wrap gap-1">{card.labels?.map(label=><CardLabel key={label.id} label={label}/>)}</div>}
      {Boolean(card.plugin_badges?.length||card.architecture_badges?.length)&&<div><CardBadges badges={card.plugin_badges} architecture={card.architecture_badges}/></div>}
      {card.kind==='mirror'&&!card.mirror_expanded&&<WorkspaceIdentity card={card} compact/>}
      {(card.kind!=='mirror'||card.mirror_expanded)&&<>{Boolean(card.custom_values?.length)&&<div className="mt-2 flex flex-wrap gap-1">{card.custom_values?.map(entry=>{const field=fields.find(current=>current.id===entry.field_id)||entry;if(!field)return null;const value=entry.value===true?'✓':entry.value===false?'Não':field.type==='date'?new Date(String(entry.value)).toLocaleDateString('pt-BR'):String(entry.value);return <span key={entry.field_id} className="max-w-full truncate rounded bg-[#e9eaed] px-1.5 py-0.5 text-[10px] text-[#44546f]">{field.name}: {value}</span>})}</div>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#626f86] empty:hidden"><WorkspaceIdentity card={card} compact/>{card.description&&<AlignLeft size={13}/>}{Boolean(card.context_count)&&<span title={`${card.context_count} contexto(s) vinculado(s)`} aria-label={`${card.context_count} contexto(s) vinculado(s)`} className="inline-flex"><Link2 size={14} className="-rotate-45"/></span>}{card.comment_count>0&&<span className="inline-flex items-center gap-1"><MessageSquare size={13}/>{card.comment_count}</span>}{card.assigned_to_me&&<span className="ml-auto"><Avatar name="Igor" size="sm"/></span>}</div>{card.checklist_total>0&&<div title="Progresso do checklist" aria-label={`Checklist: ${card.checklist_done}/${card.checklist_total}`} className={`mt-2 flex w-fit items-center gap-1 rounded px-1 text-[11px] ${card.checklist_done===card.checklist_total?'bg-[#baf3db] text-[#216e4e]':'text-[#626f86]'}`}><CheckSquare size={13}/>{card.checklist_done}/{card.checklist_total}</div>}</>}
    </div>
  </div>;
}
function SortableCard({card,listColor,fields,onOpen,onMirrorToggle,onTitleChange,onContextAction,selected,renameSelected=false,onRenameSelect}: {card:Card;listColor?:string|null;fields:CustomField[];onOpen:(card:Card,event:React.MouseEvent)=>void;onMirrorToggle:(card:Card)=>void;onTitleChange?:(card:Card)=>void;onContextAction:(action:'edit'|'archive'|'delete'|'execute'|'move',card:Card)=>void;onFileDrop?:(card:Card,files:FileList)=>void;selected:boolean;renameSelected?:boolean;onRenameSelect?:(card:Card)=>void}) {const {attributes,listeners,setNodeRef,transform,transition,isDragging}=useSortable({id:`card:${card.id}`,data:{type:'card',card}});return <div ref={setNodeRef} style={{transform:CSS.Transform.toString(transform),transition,opacity:isDragging?.35:1,zIndex:50}} {...attributes} {...listeners}><CardFace card={card} listColor={listColor} fields={fields} onClick={event=>onOpen(card,event)} onMirrorToggle={onMirrorToggle} onTitleChange={onTitleChange} onContextAction={onContextAction} selected={selected} renameSelected={renameSelected} onRenameSelect={onRenameSelect} dragging={isDragging}/></div>}
function QuickCreateCardDialog({lists,onClose,onCreate}:{lists:List[];onClose:()=>void;onCreate:(listId:string,title:string,position:number)=>Promise<unknown>}){
  const [listId,setListId]=useState(lists[0]?.id||'');
  const [title,setTitle]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(event:React.FormEvent){event.preventDefault();const list=lists.find(item=>item.id===listId);if(!list||!title.trim())return;setBusy(true);setError('');try{await onCreate(listId,title,list.cards.length);onClose()}catch(reason){setError((reason as Error).message)}finally{setBusy(false)}}
  return <Modal onClose={onClose}><form onSubmit={event=>void submit(event)} className="w-[min(92vw,440px)] p-6"><h2 className="text-lg font-bold">Criar cartão</h2><label className="mt-4 block text-sm font-medium">Lista<select autoFocus value={listId} onChange={event=>setListId(event.target.value)} className="mt-1 min-h-11 w-full rounded border px-3">{lists.map(list=><option key={list.id} value={list.id}>{list.title}</option>)}</select></label><label className="mt-3 block text-sm font-medium">Título<input value={title} onChange={event=>setTitle(event.target.value)} className="mt-1 min-h-11 w-full rounded border px-3" maxLength={300}/></label>{error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded border px-3 py-2 text-sm">Cancelar</button><button disabled={busy||!title.trim()||!listId} className="rounded bg-[#0c66e4] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy?'Criando…':'Criar cartão'}</button></div></form></Modal>;
}

function GastroComponentColumns({cards,onOpen,query}:{cards:Card[];onOpen:(card:Card)=>void;query:string}){
  const normalized=query.trim().toLocaleLowerCase('pt-BR');
  const visible=cards.filter(card=>!normalized||`${card.card_code||''} ${card.project_code||''} ${card.title} ${card.description}`.toLocaleLowerCase('pt-BR').includes(normalized));
  const lanes=[...gastroComponentColumns.map(([id,label])=>({id,label,cards:visible.filter(card=>card.change_impact?.component_ids.includes(id))})),{id:'cross-cutting',label:'Transversal',cards:visible.filter(card=>!card.change_impact?.component_ids.length)}];
  return <div data-gastro-component-columns className="flex min-h-0 flex-1 items-start gap-3 overflow-x-auto overflow-y-hidden p-3 pb-5 sm:p-5">{lanes.map(lane=><section key={lane.id} className="flex max-h-full w-[280px] shrink-0 flex-col rounded-xl bg-[#f1f2f4] p-2 sm:w-[310px]"><header className="mb-2 flex items-center justify-between gap-2 px-1 py-2"><h2 className="text-sm font-semibold text-[#172b4d]">{lane.label}</h2><span className="rounded-full bg-white px-2 py-0.5 text-xs text-[#626f86]">{lane.cards.length}</span></header><div className="min-h-16 space-y-2 overflow-y-auto">{lane.cards.map(card=><button key={card.id} type="button" onClick={()=>onOpen(card)} className="block w-full rounded-lg border border-[#dfe1e6] bg-white p-3 text-left shadow-sm hover:border-[#85b8df] focus-visible:outline-2 focus-visible:outline-[#0c66e4]"><span className="block text-sm font-semibold leading-5 text-[#172b4d]"><RequirementCardTitle title={card.title}/></span><span className="mt-2 flex flex-wrap gap-1">{card.change_impact?.core_affected&&<small className="rounded bg-[#e9f2ff] px-1.5 py-1 text-[10px] font-semibold text-[#0747a6]">Core v{card.change_impact.core_version||'?'}</small>}{card.change_impact?.plugin_ids.map(plugin=><small key={plugin} className="rounded bg-[#e9f2ff] px-1.5 py-1 text-[10px] text-[#0747a6]">{card.change_impact?.plugin_metadata?.[plugin]?.name || plugin} {card.change_impact?.plugin_versions[plugin]?`v${card.change_impact.plugin_versions[plugin]}`:''}</small>)}{card.change_impact&&<small className={`rounded px-1.5 py-1 text-[10px] ${card.change_impact.classification_source==='manual'?'bg-[#dcfff1] text-[#216e4e]':'bg-[#fff7d6] text-[#7f5f01]'}`}>{card.change_impact.classification_source==='manual'?'Classificação manual':card.change_impact.classification_source==='ai'?'Classificação por IA':'Classificação por regras'} · v{card.change_impact.impact_revision}</small>}</span></button>)}{!lane.cards.length&&<p className="px-2 py-3 text-xs text-[#626f86]">Nenhum cartão neste componente.</p>}</div></section>)}</div>;
}

export default function BoardPage({params}:{params:Promise<{id:string}>}) {
  const [toolsOpen,setToolsOpen]=useState(false);
  const cardFilter=useRef<HTMLInputElement>(null);
  const [quickCreateCard,setQuickCreateCard]=useState(false);
  const [viewState,setViewState]=useState<BoardViewState>({views:[],canWrite:false,preferredViewId:null,savedFilters:[]});
  const [viewBusy,setViewBusy]=useState(false);
  const [gastroComponentsView,setGastroComponentsView]=useState(false);
  const currentView=supportedBoardViews(viewState.views).find(view=>view.id===viewState.preferredViewId)||supportedBoardViews(viewState.views)[0];
  const droppedFiles=(...args:unknown[])=>void args;
  const lastCardTitleClick=useRef<{cardId:string;left:number;top:number;right:number;bottom:number;time:number}|null>(null);
  const pendingCardOpen=useRef<number|null>(null);
  const {confirm,confirmationModal}=useConfirmModal();
  const {id}=use(params);const router=useRouter();const searchParams=useSearchParams();const searchKey=searchParams.toString();const previousSearchKey=useRef<string|null>(null);const [board,setBoard]=useState<Board|null>(null);const [boards,setBoards]=useState<Board[]>([]);const [user,setUser]=useState<User|null>(null);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [create,setCreate]=useState(false);const [activeCard,setActiveCard]=useState<Card|null>(null);const [newList,setNewList]=useState(false);const [listTitle,setListTitle]=useState('');const [selected,setSelected]=useState<Card|null>(null);const [selectedBoard,setSelectedBoard]=useState<Board|null>(null);const [archivedPreview,setArchivedPreview]=useState<ArchivedCardPreview|null>(null);const [moveCard,setMoveCard]=useState<Card|null>(null);const [selection,setSelection]=useState<string[]>([]);const [selectionMode,setSelectionMode]=useState(false);const [selectionAnchor,setSelectionAnchor]=useState<string|null>(null);const [renameSelectedCardId,setRenameSelectedCardId]=useState<string|null>(null);const [mergeId,setMergeId]=useState<string|null>(null);const [aiMerge,setAiMerge]=useState<{title:string;description:string;items:string[];listId:string}|null>(null);const [query,setQuery]=useState('');const [fieldFilter,setFieldFilter]=useState('');const [labelFilter,setLabelFilter]=useState('');const [dueFilter,setDueFilter]=useState('');const [invite,setInvite]=useState(false);const [inviteEmail,setInviteEmail]=useState('');const [inviteError,setInviteError]=useState('');const [memberStatus,setMemberStatus]=useState('');const [renaming,setRenaming]=useState(false);const [boardTitle,setBoardTitle]=useState('');const sensors=useSensors(useSensor(MouseSensor,{activationConstraint:{distance:6}}),useSensor(TouchSensor,{activationConstraint:{delay:180,tolerance:8}}),useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
  const load=useCallback(async()=>{try{const {board:b,boards:all,views:viewOptions}=await loadBoardPageData(id,false);if(b.is_inbox){router.replace('/boards');return}setBoard(b);setBoards(all);setViewState(viewOptions);setBoardTitle(b.title);const params=new URLSearchParams(window.location.search),deepCard=params.get('card');if(deepCard){const found=b.lists?.flatMap(l=>l.cards).find(c=>c.id===deepCard);if(found?.url_token&&params.get('token')!==found.url_token)router.replace(cardUrl(id,found.id,found.url_token),{scroll:false});if(found?.kind==='mirror'&&found.source_board_id&&found.source_card_id){const source=await api<Board>(`/boards/${found.source_board_id}`);const original=source.lists?.flatMap(list=>list.cards).find(card=>card.id===found.source_card_id);if(original){setSelectedBoard(source);setSelected(original);if(original.url_token)router.replace(cardUrl(source.id,original.id,original.url_token),{scroll:false})}}else if(found){setSelectedBoard(null);setSelected(found)}}setError('')}catch(err){setError((err as Error).message)}finally{setLoading(false)}},[id,router]);
  useEffect(()=>{if(!getToken()){router.push('/');return}api<User>('/auth/me').then(u=>{setUser(u);cacheUser(u);load()}).catch(()=>{clearSession();router.push('/')});const refresh=()=>load();window.addEventListener('data:changed',refresh);window.addEventListener('plugins:changed',refresh);return()=>{window.removeEventListener('data:changed',refresh);window.removeEventListener('plugins:changed',refresh)}},[load,router]);
  useEffect(()=>{
    if(!board||loading)return;
    if(previousSearchKey.current!==null&&previousSearchKey.current!==searchKey){
      const cardId=searchParams.get('card');
      const card=cardId?board.lists?.flatMap(list=>list.cards).find(item=>item.id===cardId):null;
      if(card)window.setTimeout(()=>{setSelectedBoard(null);setSelected(card)},0);else if(!cardId)window.setTimeout(()=>{setSelected(null);setSelectedBoard(null)},0);
    }
    previousSearchKey.current=searchKey;
    const listId=searchParams.get('list');
    if(!listId)return;
    const list=document.querySelector<HTMLElement>(`[data-orbit-list="${window.CSS.escape(listId)}"]`);
    if(!list)return;
    list.scrollIntoView({behavior:'smooth',block:'nearest',inline:'center'});
    list.focus({preventScroll:true});
  },[board,loading,searchKey,searchParams]);
  const archivedCardId=searchParams.get('archivedCard');
  useEffect(()=>{
    if(!archivedCardId)return;
    let current=true;
    api<ArchivedCardPreview>(`/cards/${archivedCardId}/archive-reference`).then(card=>{
      if(!current)return;
      if(card.board_id!==id)throw new Error('O cartão arquivado pertence a outro quadro.');
      setArchivedPreview(card);
    }).catch(failure=>{if(current)setError((failure as Error).message)});
    return()=>{current=false};
  },[archivedCardId,id]);
  useEffect(()=>{const socket=io({path:'/socket.io',auth:orbitSocketAuth()});const unwatchProfileSimulation=watchOrbitProfileSimulation(socket);socket.on('connect',()=>socket.emit('board:join',id));socket.on('board:changed',(event:{boardId?:string})=>{if(event.boardId===id)void load();});socket.on('comment:changed',(event:{boardId?:string})=>{if(event.boardId===id)void load();});socket.on('notification:changed',()=>void load());socket.on('prompt:progress',(event:{boardId?:string;cardId:string;status:'queued'|'running'|'waiting_answer'|'success'|'error'})=>{if(event.boardId!==id)return;const update=(current:Board|null)=>current?{...current,lists:current.lists?.map(list=>({...list,cards:list.cards.map(card=>card.id===event.cardId?{...card,prompt:{...card.prompt,status:event.status}}:card)}))}:current;setBoard(update);setSelected(current=>current?.id===event.cardId?{...current,prompt:{...current.prompt,status:event.status}}:current);if(event.status==='success'||event.status==='error')void load();});return()=>{socket.emit('board:leave',id);unwatchProfileSimulation();socket.disconnect();};},[id,load]);
  useEffect(()=>{if(!mergeId)return;const timeout=window.setTimeout(()=>setMergeId(null),5*60*1000);return()=>window.clearTimeout(timeout)},[mergeId]);
  useEffect(()=>{const select=(event:Event)=>setRenameSelectedCardId((event as CustomEvent<string>).detail);window.addEventListener('card:rename-select',select);return()=>window.removeEventListener('card:rename-select',select)},[]);
  useEffect(()=>{if(renameSelectedCardId)window.dispatchEvent(new CustomEvent<string>('card:rename-select',{detail:renameSelectedCardId}))},[renameSelectedCardId]);
  useEffect(()=>{
    const handleClick=(event:MouseEvent)=>{
      const target=event.target instanceof Element?event.target:null;
      const last=lastCardTitleClick.current;
      const now=performance.now();
      if(last&&now-last.time<=500&&event.clientX>=last.left&&event.clientX<=last.right&&event.clientY>=last.top&&event.clientY<=last.bottom){
        lastCardTitleClick.current=null;
        if(pendingCardOpen.current!==null){window.clearTimeout(pendingCardOpen.current);pendingCardOpen.current=null}
        event.preventDefault();
        event.stopPropagation();
        setSelected(null);
        setSelectedBoard(null);
        window.history.replaceState(null,'',`/board/${id}`);
        window.dispatchEvent(new CustomEvent<string>('card:edit-title',{detail:last.cardId}));
        return;
      }
      const title=target?.closest<HTMLElement>('.kanban-card .leading-5');
      const card=title?.closest<HTMLElement>('.kanban-card');
      if(!target?.closest('button,input,textarea,select,a')&&title&&card?.dataset.cardId){
        const rect=title.getBoundingClientRect();
        lastCardTitleClick.current={cardId:card.dataset.cardId,left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,time:now};
      }else lastCardTitleClick.current=null;
    };
    document.addEventListener('click',handleClick,true);
    return()=>{document.removeEventListener('click',handleClick,true);if(pendingCardOpen.current!==null)window.clearTimeout(pendingCardOpen.current)};
  },[id]);
  async function changeView(viewId:string){setViewBusy(true);try{setViewState(await send<BoardViewState>(`/boards/${id}/views`,'PATCH',{viewId}));setError('')}catch(e){setError((e as Error).message)}finally{setViewBusy(false)}}
  async function saveViewFilters(savedFilters:SavedBoardFilter[]){setViewState(await send<BoardViewState>(`/boards/${id}/views`,'PATCH',{viewId:currentView?.id,savedFilters}))}
  async function addList(e:React.FormEvent){e.preventDefault();if(!listTitle.trim())return;try{const created=await send<{id:string}>(`/boards/${id}/lists`,'POST',{title:listTitle});remember({label:'criar lista',undo:[{path:`/lists/${created.id}/archive`,method:'POST'}],redo:[{path:`/lists/${created.id}/restore`,method:'POST'}]});await load();setError('');setListTitle('');setNewList(false)}catch(err){setError((err as Error).message)}}
  async function addCard(listId:string,text:string,position:number){
    try {
      const created=await send<Card>(`/lists/${listId}/cards`,'POST',{title:text.trim(),position});
      remember({label:'criar cartão',undo:[{path:`/cards/${created.id}/archive`,method:'POST'}],redo:[{path:`/cards/${created.id}/restore`,method:'POST'}]});
      await load();setError('');
      return created;
    } catch(err) {setError((err as Error).message);throw err}
  }
  async function openCard(card:Card,event?:React.MouseEvent){
    if(selectionMode||event?.shiftKey||event?.ctrlKey||event?.metaKey){
      const all=board?.lists?.flatMap(list=>list.cards).map(item=>item.id)||[];
      const anchor=selectionAnchor||card.id;
      const range=event?.shiftKey?all.slice(Math.min(all.indexOf(anchor),all.indexOf(card.id)),Math.max(all.indexOf(anchor),all.indexOf(card.id))+1):[card.id];
      const next=event?.shiftKey?[...new Set([...selection,...range])]:selection.includes(card.id)?selection.filter(id=>id!==card.id):[...selection,card.id];
      if(next.length>20){setError('Selecione no máximo 20 cartões.');return}
      setSelection(next);setSelectionAnchor(card.id);return;
    }
    if(selection.length){setSelection([]);setSelectionAnchor(null)}
    if(card.kind==='separator')return;
    if(card.kind==='board'&&card.target_board_id){router.push(`/board/${card.target_board_id}`);return}
    if(card.kind==='link'&&card.link_url){window.open(card.link_url,'_blank','noopener,noreferrer');return}
    if(card.kind==='mirror'&&card.source_board_id&&card.source_card_id){
      try{const source=await api<Board>(`/boards/${card.source_board_id}`);const original=source.lists?.flatMap(list=>list.cards).find(item=>item.id===card.source_card_id);if(!original)throw new Error('Cartão original indisponível.');setSelectedBoard(source);setSelected(original);if(original.url_token)router.replace(cardUrl(source.id,original.id,original.url_token),{scroll:false})}catch(error){setError((error as Error).message)}return;
    }
    setSelectedBoard(null);setSelected(card);router.replace(cardUrl(id,card.id,card.url_token),{scroll:false});
  }
  function scheduleCardOpen(card:Card,event:React.MouseEvent){
    if(selectionMode||event.shiftKey||event.ctrlKey||event.metaKey){void openCard(card,event);return}
    if(pendingCardOpen.current!==null)window.clearTimeout(pendingCardOpen.current);
    pendingCardOpen.current=window.setTimeout(()=>{pendingCardOpen.current=null;void openCard(card)},500);
  }
  async function toggleMirror(card:Card){try{await send(`/cards/${card.id}`,'PATCH',{mirror_expanded:!card.mirror_expanded});await load()}catch(error){setError((error as Error).message)}}
  async function cardContextAction(action:'edit'|'archive'|'delete'|'execute'|'move',card:Card){
    if(action==='edit'){await openCard(card);return}
    if(action==='move'){setMoveCard(card);return}
    if(action==='execute'){
      await openCard(card);
      return;
    }
    const permanent=action==='delete';
    confirm({title:permanent?'Excluir cartão definitivamente':'Arquivar cartão',description:permanent?`O cartão “${card.title}” será apagado permanentemente. Essa ação não pode ser desfeita.`:`Arquivar o cartão “${card.title}”?`,confirmLabel:permanent?'Excluir definitivamente':'Arquivar'},async()=>{try{await send(`/cards/${card.id}/archive`,'POST');if(permanent)await send(`/cards/${card.id}`,'DELETE');else remember({label:'arquivar cartão',undo:[{path:`/cards/${card.id}/restore`,method:'POST'}],redo:[{path:`/cards/${card.id}/archive`,method:'POST'}]});await load();setError('')}catch(error){setError((error as Error).message)}});
  }
  async function bulkAction(action:'move'|'copy'|'merge'|'archive'|'delete',listId?:string,inbox=false){try{
    if(action==='merge'){const proposal=await send<{title:string;description:string;items:string[]}>('/cards/ai/merge','POST',{card_ids:selection});setAiMerge({...proposal,listId:listId||board!.lists?.[0]?.id||''});return}
    else if(action==='archive'){await Promise.all(selection.map(cardId=>send(`/cards/${cardId}/archive`,'POST')));remember({label:'arquivar cartões',undo:selection.map(cardId=>({path:`/cards/${cardId}/restore`,method:'POST'})),redo:selection.map(cardId=>({path:`/cards/${cardId}/archive`,method:'POST'}))});}
    else if(action==='delete'){
      const ids=[...selection];
      confirm({title:`Excluir ${ids.length} cartão${ids.length===1?'':'ões'} definitivamente?`,description:'Os cartões selecionados serão apagados permanentemente. Essa ação não pode ser desfeita.',confirmLabel:'Excluir definitivamente'},async()=>{
        const results=await Promise.allSettled(ids.map(cardId=>send(`/cards/${cardId}`,'DELETE')));
        const failed=ids.filter((_,index)=>results[index].status==='rejected');
        await load();
        if(failed.length){setSelection(failed);setError(`${ids.length-failed.length} cartão(ões) excluído(s); ${failed.length} não puderam ser excluídos. Tente novamente.`);return}
        setSelection([]);setSelectionMode(false);setSelectionAnchor(null);setError('');
      });
      return;
    }
    else await send(`/cards/${action}`,'POST',{card_ids:selection,list_id:listId,inbox});
    setSelection([]);setSelectionMode(false);setSelectionAnchor(null);await load();setError('');
  }catch(error){setError((error as Error).message)}}
  async function acceptAiMerge(){if(!aiMerge)return;try{const result=await send<{id:string;card_id:string}>('/cards/merge','POST',{card_ids:selection,list_id:aiMerge.listId,title:aiMerge.title});await send(`/cards/${result.card_id}`,'PATCH',{description:aiMerge.description});if(aiMerge.items.length){const checklist=await send<{id:string}>(`/cards/${result.card_id}/checklists`,'POST',{title:'Checklist da mesclagem por IA'});await send(`/checklists/${checklist.id}/items`,'POST',{text:aiMerge.items.join('\n')})}setMergeId(result.id);setAiMerge(null);setSelection([]);setSelectionMode(false);setSelectionAnchor(null);await load()}catch(error){setError((error as Error).message)}}
  async function createBoard(title:string,background:string,workspaceId:string|undefined,projectEnvironmentId:string,projectEnvironmentName:string){const b=await send<Board>('/boards','POST',{title,background,workspace_id:workspaceId,project_environment_id:projectEnvironmentId,project_environment_name:projectEnvironmentName});router.push(`/board/${b.id}`)}
  async function toggleStar(){try{await send(`/boards/${id}`,'PATCH',{starred:!board!.starred});remember({label:board!.starred?'remover favorito':'favoritar quadro',undo:[{path:`/boards/${id}`,method:'PATCH',body:{starred:board!.starred}}],redo:[{path:`/boards/${id}`,method:'PATCH',body:{starred:!board!.starred}}]});await load()}catch(err){setError((err as Error).message)}}
  async function renameBoard(){if(!boardTitle.trim()||boardTitle===board?.title){setRenaming(false);return}const old=board!.title;try{await send(`/boards/${id}`,'PATCH',{title:boardTitle});remember({label:'renomear quadro',undo:[{path:`/boards/${id}`,method:'PATCH',body:{title:old}}],redo:[{path:`/boards/${id}`,method:'PATCH',body:{title:boardTitle}}]});setRenaming(false);await load()}catch(err){setError((err as Error).message)}}
  async function renameList(listId:string,title:string){const old=board?.lists?.find(l=>l.id===listId)?.title;if(!old||old===title)return;try{await send(`/lists/${listId}`,'PATCH',{title});remember({label:'renomear lista',undo:[{path:`/lists/${listId}`,method:'PATCH',body:{title:old}}],redo:[{path:`/lists/${listId}`,method:'PATCH',body:{title}}]});await load()}catch(err){setError((err as Error).message)}}
  async function listAction(list:List,action:string,payload:Record<string,unknown>={}) {
    try {
      const path=`/lists/${list.id}`;
      if(action==='insert') await send(`/boards/${id}/lists`,'POST',payload);
      else if(action==='reorder'||action==='color'||action==='collapse') {
        const body=action==='reorder'?{position:payload.position}:action==='color'?{color:payload.color}:{collapsed:payload.collapsed};
        await send(path,'PATCH',body);
        const old=action==='reorder'?{position:board?.lists?.findIndex(item=>item.id===list.id)??0}:action==='color'?{color:list.color}:{collapsed:list.collapsed};
        remember({label:'alterar lista',undo:[{path,method:'PATCH',body:old}],redo:[{path,method:'PATCH',body}]});
      }
      else if(action==='archive') { await send(`${path}/archive`,'POST'); remember({label:'arquivar lista',undo:[{path:`${path}/restore`,method:'POST'}],redo:[{path:`${path}/archive`,method:'POST'}]}); }
      else if(action==='move') await send(`${path}/move`,'POST',payload);
      else if(action==='copy') await send(`${path}/copy`,'POST',payload);
      else if(action==='moveCards') await send(`${path}/cards/move-all`,'POST',payload);
      else if(action==='archiveCards') await send(`${path}/cards/archive-all`,'POST');
      else if(action==='sort') await send(`${path}/cards/sort`,'POST',payload);
      else if(action==='restoreCard') await send(`/cards/${payload.card_id}/restore`,'POST');
      else if(action==='deleteCard') await send(`/cards/${payload.card_id}`,'DELETE');
      await load(); setError('');
    } catch(err) { setError((err as Error).message); throw err; }
  }
  async function moveToCollection(cardId:string,listId:string){
    const cardIds=selection.includes(cardId)?board?.lists?.flatMap(list=>list.cards).filter(card=>selection.includes(card.id)).map(card=>card.id)||[cardId]:[cardId];
    try{
      await send('/cards/move','POST',{card_ids:cardIds,list_id:listId});
      setSelection([]);setError('');
      window.dispatchEvent(new Event('data:changed'));
      await load();
    }catch(err){setError((err as Error).message);await load()}
  }
  function onDragEnd(event:DragEndEvent){setActiveCard(null);if(!board?.lists)return;const a=String(event.active.id);if(a.startsWith('card:')&&event.over?.data.current?.type==='collection'){void moveToCollection(a.slice(5),event.over.data.current.listId);return}if(a.startsWith('card:')&&event.over?.data.current?.type==='inbox'){
      const cardId=a.slice(5),cards=board.lists.flatMap(list=>list.cards);const selected=selection.includes(cardId)?cards.filter(card=>selection.includes(card.id)):cards.filter(card=>card.id===cardId);
      void assignCardsToInbox(selected).then(()=>{setSelection([]);setError('')}).catch(err=>setError(err.message));return;
    }if(event.active.data.current?.view==='structured')return;if(!event.over)return;const o=String(event.over.id);if(a===o)return;
    if(a.startsWith('list:')){const lists=[...board.lists];const target=o.startsWith('card:')?lists.find(l=>l.cards.some(c=>`card:${c.id}`===o))?.id:o.startsWith('list:')?o.slice(5):undefined;const from=lists.findIndex(l=>`list:${l.id}`===a),to=lists.findIndex(l=>l.id===target);if(from<0||to<0)return;const [moved]=lists.splice(from,1);lists.splice(to,0,moved);setBoard({...board,lists});send(`/lists/${moved.id}`,'PATCH',{position:to}).then(()=>{remember({label:'mover lista',undo:[{path:`/lists/${moved.id}`,method:'PATCH',body:{position:from}}],redo:[{path:`/lists/${moved.id}`,method:'PATCH',body:{position:to}}]});load()}).catch(err=>{setError(err.message);load()});return}
    if(!a.startsWith('card:'))return;const cardId=a.slice(5);const targetListId=o.startsWith('list:')?o.slice(5):board.lists.find(list=>list.cards.some(card=>`card:${card.id}`===o))?.id;if(!targetListId)return;const targetCardId=o.startsWith('card:')?o.slice(5):undefined;const plan=planCardMove(board.lists,cardId,selection,targetListId,targetCardId);if(!plan)return;setBoard({...board,lists:plan.nextLists});void send('/cards/move','POST',plan.redo[0].body).then(()=>{setSelection([]);setError('');remember({label:'mover cartão',undo:plan.undo,redo:plan.redo});return load()}).catch(err=>{setError((err as Error).message);void load()});
  }
  if(loading)return <div className="flex min-h-screen items-center justify-center bg-[#f7f8fa] text-[#626f86]">Carregando quadro...</div>;
  if(!board)return <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f7f8fa]"><h1 className="text-xl font-bold">Quadro indisponível</h1><p className="text-sm text-[#626f86]">{error}</p><button onClick={()=>router.push('/')} className="rounded bg-[#0c66e4] px-4 py-2 text-white">Voltar aos quadros</button></div>;
  const lists=board.lists||[];
return <DndContext accessibility={boardDragAccessibility} sensors={sensors} collisionDetection={boardCollisionDetection} onDragStart={e=>{const id=String(e.active.id);if(id.startsWith('card:'))setActiveCard(lists.flatMap(l=>l.cards).find(c=>c.id===id.slice(5))||null)}} onDragEnd={onDragEnd} onDragCancel={()=>setActiveCard(null)}><div className="flex h-screen min-h-[500px] flex-col"><AppHeader user={user} boards={boards} createActions={!board.record_scope?[{id:"new-card",label:"Criar cartão",onSelect:()=>setQuickCreateCard(true)},{id:"new-list",label:"Criar lista",onSelect:()=>setNewList(true)}]:[]}/><div className="flex min-h-0 flex-1"><WorkspaceSidebar boards={boards} activeId={board.id}/><div className="flex min-w-0 flex-1 flex-col" style={{background:board.background_image ? `linear-gradient(#0002,#0002),url("${board.background_image}") center/cover` : boardColors[board.background]||boardColors.blue}}><div className="shrink-0 bg-[#102940]/80 px-3 py-2 text-white sm:px-5">
  <div className="flex flex-wrap items-center gap-2">
    <div className="flex min-w-0 basis-full items-center gap-1 sm:flex-1">
      <button type="button" onClick={()=>router.push('/boards')} className="grid size-10 shrink-0 place-items-center rounded hover:bg-white/20 lg:hidden" aria-label="Voltar aos quadros"><ChevronLeft size={20}/></button>
      {renaming?<form onSubmit={async e=>{e.preventDefault();await renameBoard()}}><input autoFocus value={boardTitle} onChange={e=>setBoardTitle(e.target.value)} onBlur={()=>setRenaming(false)} className="w-36 max-w-full rounded border border-[#388bff] px-2 py-1 font-bold text-[#172b4d]"/></form>:<button disabled={Boolean(board.record_scope)} onClick={()=>setRenaming(true)} title={board.record_scope?"Nome do curso":"Renomear quadro"} className="line-clamp-3 min-w-0 rounded px-1 py-1 text-left text-base font-bold leading-5 [overflow-wrap:anywhere] hover:bg-white/20 sm:text-lg">{board.title}</button>}<button hidden={Boolean(board.record_scope)} onClick={toggleStar} className="grid size-10 shrink-0 place-items-center rounded hover:bg-white/20" title={board.starred?'Remover estrela':'Adicionar estrela'}><Star size={17} fill={board.starred?'#f5cd47':'none'} color={board.starred?'#f5cd47':'white'}/></button>
      <button type="button" aria-expanded={toolsOpen} aria-controls="board-tools" aria-label="Ferramentas do quadro" onClick={()=>setToolsOpen(open=>!open)}
        className="ml-auto grid size-11 shrink-0 place-items-center rounded-lg bg-white/10 aria-expanded:bg-white/25 sm:hidden"><SlidersHorizontal size={19}/></button>
    </div>
    <BoardPromotion board={board} detail/>
    <BoardEnvironments key={board.id} projectId={board.project_environment_id} projectName={board.project_environment_name}/>
    <div className="relative min-w-0 flex-1 sm:max-w-60">
      <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2"/>
      <input ref={cardFilter} value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setQuery('')}} aria-label="Filtrar cartões" placeholder="Filtrar cartões"
        className="min-h-11 w-full rounded-lg border border-white/50 bg-white/10 pl-8 pr-8 text-sm text-white placeholder:text-white/90"/>
      {query&&<button type="button" aria-label="Limpar filtro de cartões" className="absolute inset-y-0 right-0 grid w-9 place-items-center rounded hover:bg-white/20" onClick={()=>{setQuery('');cardFilter.current?.focus()}}><X size={16}/></button>}
    </div>
    <div className="hidden -space-x-2 sm:flex">{board.members?.slice(0,4).map(m=><Avatar key={m.id} name={m.name} size="sm"/>)}</div>
  </div>
  <div id="board-tools" className={`mt-2 grid-cols-2 flex-wrap items-center gap-2 sm:flex max-sm:max-h-[38dvh] max-sm:overflow-y-auto max-sm:[&>button]:justify-center max-sm:[&>label]:col-span-full ${toolsOpen?'grid':'hidden'}`}>
    <button hidden={Boolean(board.record_scope)} onClick={()=>{setSelectionMode(!selectionMode);setSelection([])}} className={`min-h-11 rounded-lg px-3 text-sm font-semibold ${selectionMode?'bg-[#e9d8fd] text-[#5e2a96]':'bg-white/20 text-white hover:bg-white/30'}`}>{selectionMode?'Concluir seleção':'Selecionar'}</button><InboxDropTarget/>{board.id===gastroRequirementsBoard&&<button type="button" onClick={()=>setGastroComponentsView(value=>!value)} className="col-span-full min-h-11 rounded-lg bg-white/20 px-3 text-sm font-semibold text-white hover:bg-white/30">{gastroComponentsView?'Ver fluxo de trabalho':'Ver por componente'}</button>}<BoardViewSelector views={supportedBoardViews(viewState.views)} current={currentView?.id||null} busy={viewBusy} onChange={viewId=>void changeView(viewId)}/><div className="col-span-full flex items-center justify-between gap-2">{!board.record_scope&&<ArchivedLists boardId={id} onChanged={load}/>}{!board.record_scope&&<BoardTools board={board} filters={{field:fieldFilter,setField:setFieldFilter,label:labelFilter,setLabel:setLabelFilter,due:dueFilter,setDue:setDueFilter}} onChanged={load} onDeleted={()=>router.push('/boards')}/>}</div>
  </div>
</div>{error&&<div role="alert" className="mx-4 mt-2 flex items-center justify-between rounded bg-[#ffebe6] px-3 py-2 text-sm text-[#ae2a19]">{error}<button onClick={()=>setError('')}><X size={16}/></button></div>}{selection.length>0&&<BulkCardActions board={board} boards={boards} count={selection.length} onCancel={()=>{setSelection([]);setSelectionMode(false)}} onAction={bulkAction}/>}{mergeId&&<div className="mx-3 mt-2 flex items-center gap-3 rounded bg-[#dffcf0] p-2 text-xs text-[#216e4e] sm:mx-5">Cartões mesclados. <button className="font-bold underline" onClick={async()=>{try{await send(`/card-merges/${mergeId}/undo`,'POST');setMergeId(null);await load()}catch(error){setError((error as Error).message)}}}>Desfazer agora</button><button onClick={()=>setMergeId(null)} aria-label="Fechar">×</button></div>}{board.record_scope&&<div className="mx-2 mt-2 rounded-lg bg-white p-3 text-sm text-[#172b4d] sm:mx-4"><p><strong>Escopo do quadro:</strong> {board.record_scope.label} · {board.record_scope.phases.find(phase=>phase.id===board.record_scope?.state)?.label||board.record_scope.state}</p><p className="mt-1 text-xs">As fases seguem o fluxo formal. Crie atividades usando os modelos deste quadro.</p><details className="mt-2 lg:hidden"><summary className="min-h-11 cursor-pointer py-2 font-semibold">Modelos de cartões</summary><RecordBoardModels scope={board.record_scope}/></details></div>}{gastroComponentsView&&board.id===gastroRequirementsBoard?<GastroComponentColumns cards={lists.flatMap(list=>list.cards)} onOpen={card=>void openCard(card)} query={query}/>:(<BoardViewRenderer canWrite={viewState.canWrite} view={currentView} board={board} userId={user?.id} query={query} fieldFilter={fieldFilter} labelFilter={labelFilter} dueFilter={dueFilter} onOpen={card=>void openCard(card)} onAdd={addCard} cardTypes={[]} allowTypeSelection={false} savedFilters={viewState.savedFilters} onSaveFilters={saveViewFilters} selectionMode={selectionMode} selection={selection}><SortableContext items={lists.map(l=>`list:${l.id}`)} strategy={horizontalListSortingStrategy}>{lists.map((list)=><Fragment key={list.id}><BoardList list={list} lists={lists} boards={boards} onOpen={card=>void openCard(card)} onAdd={addCard} onRename={renameList} onAction={(action,payload)=>listAction(list,action,payload)} renderCard={card=><SortableCard card={card} fields={board.custom_fields||[]} onOpen={(item,event)=>scheduleCardOpen(item,event)} onFileDrop={(item,files)=>void droppedFiles(item,files)} onMirrorToggle={item=>void toggleMirror(item)} onContextAction={(action,item)=>void cardContextAction(action,item)} selected={selection.includes(card.id)}/>} query={query} fieldFilter={fieldFilter} labelFilter={labelFilter} dueFilter={dueFilter}/></Fragment>)}</SortableContext>{!board.record_scope&&<div className="w-[272px] shrink-0 sm:w-[280px]">{newList?<form onSubmit={addList} className="rounded-xl bg-[#f1f2f4] p-2"><input autoFocus value={listTitle} onChange={e=>setListTitle(e.target.value)} placeholder="Insira o título da lista..." className="w-full rounded border border-[#388bff] px-3 py-2 text-sm"/><div className="mt-2 flex items-center gap-2"><button disabled={!listTitle.trim()} className="rounded bg-[#0c66e4] px-3 py-1.5 text-sm font-semibold text-white">Adicionar lista</button><button type="button" onClick={()=>setNewList(false)} className="rounded p-1 hover:bg-[#dfe1e6]"><X size={20}/></button></div></form>:<button onClick={()=>setNewList(true)} className="flex w-full items-center gap-2 rounded-xl bg-white/25 px-3 py-3 text-left text-sm font-semibold text-white hover:bg-white/35"><Plus size={19}/> Adicionar outra lista</button>}</div>}</BoardViewRenderer>)}<DragOverlay style={{pointerEvents:'none'}}>{activeCard&&<div className="w-[272px]"><CardFace card={activeCard} fields={board.custom_fields||[]} onClick={()=>{}} dragging/></div>}</DragOverlay></div></div>{aiMerge&&<Modal onClose={()=>setAiMerge(null)}><div className="p-6"><h2 className="text-lg font-bold">Proposta de mesclagem por IA</h2><input value={aiMerge.title} onChange={event=>setAiMerge({...aiMerge,title:event.target.value})} className="mt-4 w-full rounded border p-2 font-semibold"/><textarea value={aiMerge.description} onChange={event=>setAiMerge({...aiMerge,description:event.target.value})} className="mt-3 min-h-36 w-full rounded border p-2 text-sm"/><p className="mt-3 text-xs font-bold">Checklist</p><ul className="mt-1 list-disc pl-5 text-sm">{aiMerge.items.map((item,index)=><li key={index}>{item}</li>)}</ul><button onClick={()=>void acceptAiMerge()} className="mt-5 rounded bg-[#6554c0] px-3 py-2 text-sm font-bold text-white">Confirmar mesclagem</button></div></Modal>}{moveCard&&<Modal onClose={()=>setMoveCard(null)}><div className="w-[min(92vw,420px)] p-6"><h2 className="mb-1 text-lg font-bold">Mover cartão</h2><p className="mb-5 text-sm text-[#626f86]">Escolha o quadro e a lista de destino.</p><CardOperations card={moveCard} board={board} onChanged={load} onMoved={async()=>{setMoveCard(null);await load()}}/></div></Modal>}{archivedPreview&&archivedPreview.id===archivedCardId&&<Modal onClose={()=>{setArchivedPreview(null);router.replace(`/board/${id}`,{scroll:false})}}><article className="w-[min(92vw,760px)] p-6"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wide text-[#ae2a19]">Demanda arquivada</p><h2 className="mt-1 text-xl font-bold text-[#172b4d]">{archivedPreview.title}</h2><p className="mt-1 text-sm text-[#626f86]">{archivedPreview.board_title} · {archivedPreview.list_title} · revisão {archivedPreview.card_revision}</p></div><button type="button" className="rounded p-2 hover:bg-[#f1f2f4]" aria-label="Fechar cartão arquivado" onClick={()=>{setArchivedPreview(null);router.replace(`/board/${id}`,{scroll:false})}}><X size={18}/></button></div>{archivedPreview.labels.length>0&&<div className="mt-4 flex flex-wrap gap-2">{archivedPreview.labels.map(label=><span key={label.name} className="rounded px-2 py-1 text-xs font-semibold" style={{background:label.color==='red'?'#ffebe6':'#f1f2f4',color:label.color==='red'?'#ae2a19':'#44546f'}}>{label.name}</span>)}</div>}<div className="mt-5 max-h-[55vh] overflow-auto whitespace-pre-wrap rounded-lg border border-[#dfe1e6] bg-[#f7f8fa] p-4 text-sm leading-6 text-[#172b4d]">{archivedPreview.description||'Este cartão não possui descrição.'}</div><p className="mt-3 text-xs text-[#626f86]">Arquivado em {new Date(archivedPreview.archived_at).toLocaleString('pt-BR')} · o histórico de revisões foi preservado.</p><DevelopmentHistory cardId={archivedPreview.id}/></article></Modal>}{selected&&<CardDialog key={selected.id} card={selected} board={selectedBoard||board} recordContent={board.record_scope&&selected.id===board.record_scope.primary_card_id?<RecordBoardContext scope={board.record_scope} onChanged={load}/>:undefined} onClose={()=>{setSelected(null);window.history.replaceState(null,'',`/board/${id}`)}} onChanged={async()=>{await load();const updated=await api<Board>(`/boards/${selectedBoard?.id||id}`);if(selectedBoard)setSelectedBoard(updated);const card=updated.lists?.flatMap(l=>l.cards).find(c=>c.id===selected.id);if(card)setSelected(card)}} onDeleted={async()=>{setSelected(null);await load()}}/>}{invite&&<Modal onClose={()=>setInvite(false)}><div className="p-6"><h2 className="mb-2 text-lg font-bold">Compartilhar quadro</h2><p className="mb-5 text-sm text-[#626f86]">Convide alguém que já possui uma conta usando o e-mail.</p><form onSubmit={async e=>{e.preventDefault();try{await send(`/boards/${id}/members`,'POST',{email:inviteEmail});await load();setInviteEmail('');setInvite(false);setInviteError('');setMemberStatus('')}catch(err){setInviteError((err as Error).message)}}} className="flex gap-2"><input type="email" required value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)} placeholder="E-mail da pessoa" className="min-w-0 flex-1 rounded border border-[#8590a2] px-3 py-2 text-sm"/><button className="rounded bg-[#0c66e4] px-3 text-sm font-semibold text-white">Convidar</button></form>{inviteError&&<p role="alert" className="mt-2 rounded bg-[#ffebe6] p-2 text-xs text-[#ae2a19]">{inviteError}</p>}{memberStatus&&<p role="status" className="mt-2 rounded bg-emerald-50 p-2 text-xs text-emerald-800">{memberStatus}</p>}<div className="mt-6 border-t border-[#dfe1e6] pt-4"><h3 className="mb-3 text-sm font-bold">Membros do quadro</h3><div className="space-y-2">{board.members?.map(m=><div key={m.id} className="flex flex-wrap items-center gap-2"><Avatar name={m.name}/><div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{m.name}</div><div className="truncate text-xs text-[#626f86]">{m.email}</div></div><span className="text-xs text-[#626f86]">{m.role==='owner'?'Proprietário':'Membro'}</span>{m.direct_board_share&&m.role!=='owner'&&m.id!==user?.id&&<button type="button" className="min-h-11 rounded border px-3 text-xs font-semibold" onClick={()=>confirm({title:`Remover ${m.name} do quadro?`,description:"O compartilhamento direto será removido. Se a pessoa também tiver acesso pelo grupo, esse acesso permanece.",confirmLabel:'Remover acesso'},async()=>{try{const result=await send<{accessRemains:boolean}>(`/boards/${id}/members/${m.id}`,'DELETE');await load();setInviteError('');setMemberStatus(result.accessRemains?"Compartilhamento direto removido; a pessoa ainda tem acesso pelo grupo.":'Compartilhamento direto removido.')}catch(error){setInviteError((error as Error).message)}})}>Remover acesso</button>}</div>)}</div></div></div></Modal>}{confirmationModal}{quickCreateCard&&<QuickCreateCardDialog lists={lists} onClose={()=>setQuickCreateCard(false)} onCreate={addCard}/>}{create&&<CreateBoardModal onClose={()=>setCreate(false)} onCreate={createBoard}/>}</div></DndContext>;
}
