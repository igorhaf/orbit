import { api } from './api-client';
import type { Board } from './api-contract';
import type { BoardViewState } from '../plugins/board-views/contract';

type CardType = { id: string; name: string };

/** Fetches the common board state while retaining optional card types for the hosts that use them. */
export async function loadBoardPageData(id: string, includeCardTypes: true): Promise<{ board: Board; boards: Board[]; views: BoardViewState; cardTypes: CardType[] }>;
export async function loadBoardPageData(id: string, includeCardTypes: false): Promise<{ board: Board; boards: Board[]; views: BoardViewState }>;
export async function loadBoardPageData(id: string, includeCardTypes: boolean) {
  if (includeCardTypes) {
    const [board, boards, typeOptions, views] = await Promise.all([
      api<Board>(`/boards/${id}`),
      api<Board[]>('/boards'),
      api<{ types: CardType[] }>(`/boards/${id}/card-types`),
      api<BoardViewState>(`/boards/${id}/views`),
    ]);
    return { board, boards, views, cardTypes: typeOptions.types };
  }
  const [board, boards, views] = await Promise.all([
    api<Board>(`/boards/${id}`),
    api<Board[]>('/boards'),
    api<BoardViewState>(`/boards/${id}/views`),
  ]);
  return { board, boards, views };
}

export function linkPreview(raw:string){
  try{
    const url=new URL(raw),host=url.hostname.replace(/^www\./,'');
    if(host==='youtube.com'||host==='m.youtube.com'||host==='youtu.be'){
      const video=host==='youtu.be'?url.pathname.slice(1):url.searchParams.get('v');
      if(video&&/^[\w-]{11}$/.test(video))return {service:'YouTube',title:'Vídeo do YouTube',detail:url.pathname,thumbnail:`https://i.ytimg.com/vi/${video}/hqdefault.jpg`};
    }
    if(host==='github.com'){
      const [owner,repo]=url.pathname.split('/').filter(Boolean);
      if(owner&&repo)return {service:'GitHub',title:`${owner} / ${repo}`,detail:'Repositório GitHub',thumbnail:null};
    }
    if(host==='figma.com')return {service:'Figma',title:decodeURIComponent(url.pathname.split('/').filter(Boolean).at(-1)||'Arquivo Figma').replace(/-/g,' '),detail:'Arquivo de design',thumbnail:null};
    return {service:host,title:decodeURIComponent(url.pathname.split('/').filter(Boolean).at(-1)||host).replace(/[-_]/g,' ').slice(0,100),detail:url.href,thumbnail:null};
  }catch{return {service:'Link',title:raw,detail:raw,thumbnail:null}}
}

