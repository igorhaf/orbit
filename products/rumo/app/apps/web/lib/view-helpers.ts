import type {RunRevisionFreshness} from './api-contract';

export const withExpansion = (original: string, expansion: string, originalHeading?: string) => {
  const source = original.trim();
  const detail = expansion.trim();
  if (!source) return detail;
  return `${originalHeading ? `### ${originalHeading}\n\n` : ""}${source}\n\n---\n\n### Detalhamento\n\n${detail}`;
};
export const initials = (name: string) => name.split(' ').filter(Boolean).slice(0,2).map(n => n[0].toUpperCase()).join('');
export const cardUrl = (boardId: string, cardId?: string | null, token?: string | null) => `/board/${boardId}${cardId ? `?card=${cardId}${token ? `&token=${encodeURIComponent(token)}` : ''}` : ''}`;
export const dateLabel = (date: string) => new Date(date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
export const boardColors: Record<string,string> = {
  blue: 'linear-gradient(135deg,#126aaf,#074b88)',
  teal: 'linear-gradient(135deg,#16969b,#075e73)',
  purple: 'linear-gradient(135deg,#8e68cb,#534292)',
  pink: 'linear-gradient(135deg,#c96c9b,#935377)',
  orange: 'linear-gradient(135deg,#df8751,#a45343)',
  green: 'linear-gradient(135deg,#6b9b6d,#376e63)',
  sunset: 'linear-gradient(135deg,#d27977 0%,#a3568c 50%,#575ca0 100%)',
  ocean: 'linear-gradient(135deg,#4c94b0 0%,#31748d 50%,#1a4e73 100%)',
};
export const labelColors: Record<string,string> = {
  green:'linear-gradient(135deg,#5ed6a1,#2d9d73)', green_light:'linear-gradient(135deg,#c9f7e0,#a7e9cc)', green_dark:'linear-gradient(135deg,#31865f,#17533d)',
  yellow:'linear-gradient(135deg,#f8d85f,#d9aa2e)', yellow_light:'linear-gradient(135deg,#fbedb6,#f2d77e)', yellow_dark:'linear-gradient(135deg,#9b760c,#644901)',
  orange:'linear-gradient(135deg,#ffb276,#df784c)', orange_light:'linear-gradient(135deg,#ffead9,#ffcda9)', orange_dark:'linear-gradient(135deg,#b46216,#773807)',
  red:'linear-gradient(135deg,#fa8178,#d9534f)', red_light:'linear-gradient(135deg,#ffe4e1,#ffc2be)', red_dark:'linear-gradient(135deg,#c43e31,#861c14)',
  purple:'linear-gradient(135deg,#ad9ff4,#7966ca)', purple_light:'linear-gradient(135deg,#ebe7ff,#d1c8fa)', purple_dark:'linear-gradient(135deg,#705fca,#49388f)',
  blue:'linear-gradient(135deg,#70adff,#397bd6)', blue_light:'linear-gradient(135deg,#deebff,#b8d5fb)', blue_dark:'linear-gradient(135deg,#2174e6,#084da9)',
  pink:'linear-gradient(135deg,#ed8bc5,#c05296)', pink_light:'linear-gradient(135deg,#ffe3f3,#f6bcdd)', pink_dark:'linear-gradient(135deg,#bd4c98,#7a2260)',
  teal:'linear-gradient(135deg,#76d3dc,#3f9eaa)', teal_light:'linear-gradient(135deg,#dcf7fb,#afe4ef)', teal_dark:'linear-gradient(135deg,#2f8199,#155367)',
  lime:'linear-gradient(135deg,#a8d95b,#74a832)', lime_light:'linear-gradient(135deg,#e1f7bd,#c3e890)', lime_dark:'linear-gradient(135deg,#658c2d,#3a5515)',
  gray:'linear-gradient(135deg,#9aa4b4,#687587)', gray_light:'linear-gradient(135deg,#edf0f3,#d0d6dd)', gray_dark:'linear-gradient(135deg,#596a7d,#354254)',
  none:'linear-gradient(135deg,#f2f3f5,#dfe1e6)',
};
export const labelTextColor = (color:string) => /_light$|^none$/.test(color) ? '#172b4d' : '#fff';

/** Compare the captured revision with the newest revision known by the API or card UI. */
export function runRevisionFreshness(run:{card_revision?:number|null;current_card_revision?:number;freshness?:RunRevisionFreshness;status?:string},cardRevision?:number):RunRevisionFreshness {
  if(!Number.isSafeInteger(run.card_revision)||(run.card_revision??0)<1)return 'unversioned';
  const known=[cardRevision,run.current_card_revision].filter((revision):revision is number=>Number.isSafeInteger(revision)&&(revision??0)>0);
  if(known.length){
    if(run.card_revision!==Math.max(...known))return 'stale';
    return run.freshness==='pending'||['queued','running','waiting_answer'].includes(run.status||'')?'pending':'current';
  }
  return run.freshness||'unversioned';
}
export function runRevisionLabel(run:{card_revision?:number|null;current_card_revision?:number;freshness?:RunRevisionFreshness;status?:string},cardRevision?:number):string {
  const freshness=runRevisionFreshness(run,cardRevision);
  if(freshness==='unversioned')return 'Execução sem revisão registrada. Reexecute para vincular o resultado à demanda atual.';
  if(freshness==='pending')return `Execução vinculada à revisão r${run.card_revision} do cartão. Ainda não há resultado final.`;
  const current=Math.max(cardRevision||0,run.current_card_revision||0);
  return freshness==='stale'
    ? `Execução de uma revisão anterior: r${run.card_revision}${current?`; cartão atual r${current}`:''}. A demanda foi alterada; revise o resultado antes de reutilizá-lo.`
    : `Execução da revisão r${run.card_revision} do cartão.`;
}
