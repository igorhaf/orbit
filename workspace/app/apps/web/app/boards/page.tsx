"use client";
import {useCreationAvailability} from '@/plugins/project-boards/use-creation-availability';
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Clock3,
  LayoutDashboard,
  Plus,
  Search,
  Star,
} from "lucide-react";
import {
  api,
  send,
} from "@/lib/api-client";
import type {
  Board,
  User,
} from "@/lib/api-contract";
import {
  clearSession,
  getToken,
  setUser,
} from "@/lib/session";
import { loadBoardDirectory, toggleBoardFavorite, reorderBoardFavorites, selectBoardDirectory } from "@/lib/board-directory-flow";
import {
  AppHeader,
  BoardTile,
  CreateBoardModal,
  WorkspaceSidebar,
} from "@/components/ui";
import { usePluginAvailability } from '@/lib/plugin-availability';
import { useHydrated } from "@/lib/use-hydrated";

export default function BoardsPage() {
  const {canCreateBoard}=useCreationAvailability();
  const router = useRouter();
  const {processBoards} = usePluginAvailability();
  const [user, setCurrentUser] = useState<User | null>(null);
  const [boards, setBoards] = useState<Board[]>([]);
  const ready = useHydrated();
  const [query, setQuery] = useState("");
  const [create, setCreate] = useState(false);
  const [createFocusTarget, setCreateFocusTarget] = useState<HTMLElement | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const { boards } = await loadBoardDirectory(false);
      setBoards(boards);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);
  useEffect(() => {
    if (!getToken()) {
      router.push("/");
      return;
    }
    const params = new URLSearchParams(window.location.search);
    api<User>("/auth/me")
      .then((account) => {
        setCurrentUser(account);
        setUser(account);
        load();
        if (params.has("create")) setCreate(true);
      })
      .catch(() => {
        clearSession();
        router.push("/");
      });
    const onChange = () => load();
    window.addEventListener("data:changed", onChange);
    return () => window.removeEventListener("data:changed", onChange);
  }, [load, router]);
  async function createBoard(
    title: string,
    background: string,
    workspaceId: string|undefined,
    projectEnvironmentId: string,
    projectEnvironmentName: string,
  ) {
    const board = await send<Board>("/boards", "POST", {
      title,
      background,
      workspace_id: workspaceId,
      project_environment_id: projectEnvironmentId,
      project_environment_name: projectEnvironmentName,
    });
    router.push(`/board/${board.id}`);
  }
  async function toggleStar(board: Board) {
    try {
      await toggleBoardFavorite(board);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  async function moveFavorite(index: number, direction: -1 | 1) {
    try {
      if (await reorderBoardFavorites(boards, index, direction)) await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  if (!ready) return (
    <div className="min-h-screen bg-[#f7f8fa]">
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1200px] px-4 py-5 sm:px-8 md:py-8">
        <p className="mb-1 text-xs font-bold uppercase tracking-[.12em] text-[#626f86]">QUADROS</p>
        <h1 className="text-[26px] font-bold tracking-tight sm:text-[30px]">Seus quadros</h1>
        <p role="status" className="mt-2 text-sm text-[#626f86]">Carregando seus quadros…</p>
      </main>
    </div>
  );
  if (!user) return null;
  const { visibleBoards, filtered, favorites, recent } = selectBoardDirectory(boards, query);
  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8fa]">
      <AppHeader user={user} boards={boards} />
      <div className="flex min-h-0 flex-1">
        <WorkspaceSidebar
          boards={boards}
         
          onChoose={(id) => router.push(id ? `/board/${id}` : "/boards")}
        />
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1200px] px-4 py-5 sm:px-8 md:py-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-[26px] font-bold tracking-tight sm:text-[30px]">
                Seus quadros
              </h1>
              <p className="mt-1 text-sm text-[#626f86]">
                Acesse e organize os projetos da sua conta.
              </p>
            </div>
            <div className="flex gap-2">
              {canCreateBoard&&<button
                onClick={(event) => { setCreateFocusTarget(event.currentTarget); setCreate(true); }}
                className="flex items-center gap-2 rounded bg-[#0c66e4] px-3 py-2 text-sm font-semibold text-white hover:bg-[#0055cc]"
              >
                <Plus size={17} /> Criar quadro
              </button>}
            </div>
          </div>
          {error && (
            <p
              role="alert"
              className="mb-5 rounded bg-[#ffebe6] p-3 text-sm text-[#ae2a19]"
            >
              {error}
            </p>
          )}
          <div className="relative mb-6 max-w-[360px]">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#626f86]"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar seus quadros"
              aria-label="Filtrar seus quadros"
              className="w-full rounded border border-[#8590a2] bg-white py-2 pl-9 pr-3 text-sm"
            />
          </div>
          {favorites.length > 0 && (
            <section className="mb-9">
              <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
                <Star size={19} /> Quadros favoritos
              </h2>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-4">
                {favorites.map((board, index) => (
                  <div key={board.id} className="relative min-w-0">
                    <BoardTile action="reorder"
                      board={board}
                      onClick={() => router.push(`/board/${board.id}`)}
                    />
                    <div className="absolute bottom-1 right-1 flex rounded-lg bg-black/25 text-white">
                      <button
                        onClick={() => moveFavorite(index, -1)}
                        disabled={index === 0}
                        title="Mover favorito para cima" aria-label={`Mover ${board.title} para cima`}
                        className="grid size-11 place-items-center rounded-lg hover:bg-white/20"
                      >
                        <ArrowUp size={17} />
                      </button>
                      <button
                        onClick={() => moveFavorite(index, 1)}
                        disabled={index === favorites.length - 1}
                        title="Mover favorito para baixo" aria-label={`Mover ${board.title} para baixo`}
                        className="grid size-11 place-items-center rounded-lg hover:bg-white/20"
                      >
                        <ArrowDown size={17} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          {recent.length > 0 && (
            <section className="mb-9">
              <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
                <Clock3 size={19} /> Acessados recentemente
              </h2>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-4">
                {recent.map((board) => (
                  <BoardTile
                    key={board.id}
                    board={board}
                    onClick={() => router.push(`/board/${board.id}`)}
                  />
                ))}
              </div>
            </section>
          )}
          <section>
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
              <LayoutDashboard size={19} /> Todos os quadros
            </h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-4">
              {processBoards.filter(board=>board.name.toLowerCase().includes(query.toLowerCase())).map(board=><button key={board.id} onClick={()=>router.push(board.href)} className="min-h-[112px] min-w-0 rounded-xl border bg-white p-4 text-left shadow-sm"><strong className="block break-words">{board.name}</strong><span className="mt-2 block text-sm">Gestão estruturada · grupos e fases</span></button>)}
              {filtered.filter((board) => !board.is_inbox && !board.is_collection).map((board) => (
                      <div key={board.id} className="relative min-w-0">
                        <BoardTile action="favorite"
                          board={board}
                          onClick={() => router.push(`/board/${board.id}`)}
                        />
                        <button
                          onClick={() => toggleStar(board)}
                          aria-pressed={Boolean(board.starred)}
                          aria-label={`${board.starred ? "Remover dos favoritos" : "Adicionar aos favoritos"} · ${board.title}`}
                          className="absolute bottom-1 right-1 grid size-11 place-items-center rounded-lg text-white hover:bg-white/20 aria-pressed:text-amber-300"
                          title={
                            board.starred
                              ? "Remover favorito"
                              : "Adicionar favorito"
                          }
                        >
                          <Star
                            size={18}
                            fill={board.starred ? "currentColor" : "none"}
                          />
                        </button>
                      </div>
                    ))}
              {canCreateBoard&&<button
                onClick={(event) => { setCreateFocusTarget(event.currentTarget); setCreate(true); }}
                className="flex min-h-32 items-center justify-center gap-2 rounded-xl bg-[#dfe1e6] p-3 text-center text-sm font-semibold text-[#44546f] hover:bg-[#cdd3db]"
              >
                <Plus size={18} /> Criar novo quadro
              </button>}
            </div>
            {visibleBoards.length > 0 && filtered.length === 0 && (
              <p className="py-8 text-sm text-[#626f86]">
                Nenhum quadro encontrado para “{query}”.
              </p>
            )}
          </section>
        </main>
      </div>
      {create && canCreateBoard && (
        <CreateBoardModal
          onClose={() => setCreate(false)}
          onCreate={createBoard}
          restoreFocusTo={createFocusTarget}
        />
      )}
    </div>
  );
}
