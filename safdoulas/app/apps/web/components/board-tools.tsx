"use client";
import {useCreationAvailability} from '@/plugins/project-boards/use-creation-availability';
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  Copy,
  History,
  ImagePlus,
  Info,
  Link2,
  MoreHorizontal,
  Paintbrush,
  Printer,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  SlidersHorizontal,
} from "lucide-react";
import {
  Activity,
  AiModel,
  AiProject,
  api,
  Board,
  boardColors,
  send,
  TrelloBoardOption,
  TrelloConnection,
} from "@/lib/api";
import { customFieldFilterValue } from "@/plugins/board-views/custom-field-filter";
import { remember } from "@/lib/history";
import { boardColorLabels, Modal, useConfirmModal } from "./ui";
import { RichText } from "./rich-text";
import { AiEffortField, AiModelFields } from "./ai-model-fields";
export { RichText } from "./rich-text";

type Panel =
  "about" | "activity" | "background" | "copy" | "trello" | "ai" | null;
export function BoardTools({
  board,
  trelloEnabled,
  onChanged,
  onClosed,
  onDeleted,
  filters,
  aiEnabled = true,
}: {
  board: Board;
  trelloEnabled: boolean;
  aiEnabled?: boolean;
  onChanged: () => Promise<void>;
  onClosed: () => void;
  onDeleted: () => void;
  filters?: {
    field: string; setField: (value: string) => void;
    label: string; setLabel: (value: string) => void;
    due: string; setDue: (value: string) => void;
  };
}) {
  const router = useRouter();
  const {canCreateBoard}=useCreationAvailability();
  const { confirm, confirmationModal } = useConfirmModal();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [advancedFilters, setAdvancedFilters] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [panelRestoreFocusTo, setPanelRestoreFocusTo] = useState<HTMLElement | null>(null);
  const [description, setDescription] = useState(board.description || "");
  const [copyTitle, setCopyTitle] = useState(`${board.title} (cópia)`);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [commentsOnly, setCommentsOnly] = useState(false);
  const [connections, setConnections] = useState<TrelloConnection[]>([]);
  const [trelloBoards, setTrelloBoards] = useState<TrelloBoardOption[]>([]);
  const [trelloBoardId, setTrelloBoardId] = useState("");
  const [models, setModels] = useState<AiModel[]>([]);
  const [projects, setProjects] = useState<AiProject[]>([]);
  const selectedAiProject = projects.find((project) => project.id === board.ai_default_project_id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!menu) return;
    const closeOutside = (event: Event) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [menu]);
  useEffect(() => {
    if (panel !== "activity") return;
    api<Activity[]>(`/boards/${board.id}/activity?commentsOnly=${commentsOnly}`)
      .then(setActivities)
      .catch((err) => setError((err as Error).message));
  }, [board.id, panel, commentsOnly]);
  useEffect(() => {
    if (panel !== "trello") return;
    Promise.all([
      api<TrelloConnection[]>(`/boards/${board.id}/trello`),
      api<TrelloBoardOption[]>(`/boards/${board.id}/trello/available`),
    ])
      .then(([linked, available]) => {
        setConnections(linked);
        setTrelloBoards(available);
        if (!trelloBoardId) setTrelloBoardId(available[0]?.id || "");
      })
      .catch((err) => setError((err as Error).message));
  }, [board.id, panel, trelloBoardId]);
  useEffect(() => {
    if (aiEnabled && panel === "ai")
      Promise.all([
        api<AiModel[]>("/ai/models"),
        api<AiProject[]>("/ai/projects"),
      ])
        .then(([availableModels, availableProjects]) => {
          setModels(availableModels);
          setProjects(availableProjects);
        })
        .catch((err) => setError((err as Error).message));
  }, [panel, aiEnabled]);
  async function run(action: () => Promise<unknown>, refresh = true) {
    setBusy(true);
    setError("");
    try {
      await action();
      if (refresh) await onChanged();
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  function open(next: Panel) {
    const active = document.activeElement;
    const menuTrigger = menuRef.current?.querySelector<HTMLElement>('button[title="Menu do quadro"]') ?? null;
    setPanelRestoreFocusTo(menuRef.current?.contains(active) && menuTrigger
      ? menuTrigger
      : active instanceof HTMLElement ? active : null);
    setMenu(false);
    setError("");
    setPanel(next);
  }
  async function saveDescription() {
    const before = board.description || "";
    if (
      await run(() => send(`/boards/${board.id}`, "PATCH", { description }))
    ) {
      remember({
        label: "editar descrição do quadro",
        undo: [
          {
            path: `/boards/${board.id}`,
            method: "PATCH",
            body: { description: before },
          },
        ],
        redo: [
          {
            path: `/boards/${board.id}`,
            method: "PATCH",
            body: { description },
          },
        ],
      });
      setFeedback("Descrição salva.");
    }
  }
  async function upload(file: File) {
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 1500000
    ) {
      setError("Escolha PNG, JPEG ou WebP com até 1,5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === "string")
        await run(() =>
          send(`/boards/${board.id}/background`, "POST", {
            data_url: reader.result,
          }),
        );
    };
    reader.onerror = () => setError("Não foi possível ler a imagem.");
    reader.readAsDataURL(file);
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/board/${board.id}`,
      );
      setFeedback("Link copiado.");
      setMenu(false);
    } catch {
      setError("Não foi possível copiar o link.");
    }
  }
  function closeBoard() {
    confirm(
      { title: "Fechar quadro", description: `Fechar o quadro “${board.title}”? Você poderá reabri-lo depois.`, confirmLabel: "Fechar" },
      async () => { if (await run(() => send(`/boards/${board.id}/close`, "PATCH"), false)) onClosed(); },
    );
  }
  function deleteBoard() {
    confirm(
      { title: "Excluir quadro", description: `Excluir permanentemente o quadro “${board.title}” e todo o conteúdo? Esta ação não pode ser desfeita.`, confirmLabel: "Excluir" },
      async () => { if (await run(() => send(`/boards/${board.id}`, "DELETE"), false)) onDeleted(); },
    );
  }
  return (
    <>
      {aiEnabled && !board.closed_at && (
        <button
          type="button"
          onClick={() => open("ai")}
          className="flex items-center gap-1.5 rounded bg-white/20 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/30"
          title="Definir modelo, versão e esforço padrão para os cartões deste quadro"
        >
          <Sparkles size={15} />
          <span className="hidden md:inline">Padrões de IA</span>
        </button>
      )}
      <div ref={menuRef} className="relative">
        <button
          onClick={() => setMenu(!menu)}
          className="rounded p-1.5 hover:bg-white/20"
          title="Menu do quadro"
          aria-expanded={menu}
        >
          <MoreHorizontal size={20} />
        </button>
        {menu && (
          <div className="absolute right-0 top-9 z-30 max-h-[75vh] w-60 overflow-y-auto rounded-lg bg-white p-2 text-sm text-[#172b4d] shadow-dialog">
            <p className="px-2 py-2 font-bold">Menu do quadro</p>
            {filters && !board.closed_at && (
              <section className="mb-2 border-b border-[#dfe1e6] pb-2">
                <button type="button" onClick={() => setAdvancedFilters(value => !value)} aria-expanded={advancedFilters} className="flex min-h-9 w-full items-center gap-2 rounded px-2 text-left font-semibold hover:bg-[#f1f2f4]">
                  <SlidersHorizontal size={16} /> Filtro avançado
                </button>
                {advancedFilters && <div className="space-y-2 px-2 pb-2 pt-1">
                  <select aria-label="Filtrar por campo" value={filters.field} onChange={event => filters.setField(event.target.value)} className="h-9 w-full rounded border border-[#c1c7d0] bg-white px-2 text-sm text-[#172b4d]"><option value="">Campos: todos</option>{board.custom_fields?.flatMap(field => field.type === "checkbox" ? [<option key={customFieldFilterValue(field.id,"checkbox","true")} value={customFieldFilterValue(field.id,"checkbox","true")}>{field.name}: marcado</option>, <option key={customFieldFilterValue(field.id,"checkbox","false")} value={customFieldFilterValue(field.id,"checkbox","false")}>{field.name}: desmarcado</option>] : field.type === "dropdown" ? field.options.map(option => <option key={customFieldFilterValue(field.id,"dropdown",option)} value={customFieldFilterValue(field.id,"dropdown",option)}>{field.name}: {option}</option>) : [])}</select>
                  <select aria-label="Filtrar por etiqueta" value={filters.label} onChange={event => filters.setLabel(event.target.value)} className="h-9 w-full rounded border border-[#c1c7d0] bg-white px-2 text-sm text-[#172b4d]"><option value="">Todas as etiquetas</option>{board.labels?.map(label => <option key={label.id} value={label.id}>{label.name || "Sem nome"}</option>)}</select>
                  <select aria-label="Filtrar por prazo" value={filters.due} onChange={event => filters.setDue(event.target.value)} className="h-9 w-full rounded border border-[#c1c7d0] bg-white px-2 text-sm text-[#172b4d]"><option value="">Todos os prazos</option><option value="overdue">Vencidos</option><option value="week">7 dias</option><option value="none">Sem prazo</option></select>
                </div>}
              </section>
            )}
            <MenuButton
              icon={<Info size={16} />}
              label="Sobre este quadro"
              onClick={() => open("about")}
            />
            <MenuButton
              icon={<History size={16} />}
              label="Atividade"
              onClick={() => open("activity")}
            />
            {aiEnabled && !board.closed_at && (
            <MenuButton
              icon={<Sparkles size={16} />}
              label="Padrões de IA dos cartões"
              onClick={() => open("ai")}
            />
            )}
            {!board.closed_at && trelloEnabled && (
              <MenuButton
                icon={<RefreshCw size={16} />}
                label="Sincronização Trello"
                onClick={() => open("trello")}
              />
            )}
            {!board.closed_at && (
              <MenuButton
                icon={<Paintbrush size={16} />}
                label="Plano de fundo"
                onClick={() => open("background")}
              />
            )}
            {canCreateBoard&&<MenuButton
              icon={<Copy size={16} />}
              label="Copiar quadro"
              onClick={() => open("copy")}
            />}
            <MenuButton
              icon={<Link2 size={16} />}
              label="Copiar link"
              onClick={copyLink}
            />
            <MenuButton
              icon={<Printer size={16} />}
              label="Imprimir quadro"
              onClick={() => router.push(`/board/${board.id}/print`)}
            />
            {board.closed_at ? (
              <MenuButton
                icon={<RotateCcw size={16} />}
                label="Reabrir quadro"
                onClick={async () => {
                  setMenu(false);
                  if (
                    await run(() => send(`/boards/${board.id}/reopen`, "PATCH"))
                  )
                    setFeedback("Quadro reaberto.");
                }}
              />
            ) : (
              <MenuButton
                icon={<Archive size={16} />}
                label="Fechar quadro"
                onClick={() => {
                  setMenu(false);
                  closeBoard();
                }}
              />
            )}
            <div className="my-1 border-t border-[#dfe1e6]" />
            <MenuButton
              icon={<Trash2 size={16} />}
              label="Excluir permanentemente"
              danger
              onClick={() => {
                setMenu(false);
                deleteBoard();
              }}
            />
          </div>
        )}
      </div>
      {feedback && (
        <span className="rounded bg-white/20 px-2 py-1 text-xs" role="status">
          {feedback}
        </span>
      )}
      {error && !panel && (
        <span
          className="rounded bg-[#ffebe6] px-2 py-1 text-xs text-[#ae2a19]"
          role="alert"
        >
          {error}
        </span>
      )}
      {panel && (
        <Modal restoreFocusTo={panelRestoreFocusTo} onClose={() => setPanel(null)}>
          <div className="max-h-[80vh] overflow-y-auto p-6 text-[#172b4d]">
            <h2 className="mb-4 pr-8 text-lg font-bold">
              {panel === "about"
                ? "Sobre este quadro"
                : panel === "activity"
                  ? "Atividade do quadro"
                  : panel === "background"
                    ? "Plano de fundo"
                    : panel === "trello"
                      ? "Sincronização Trello"
                      : panel === "ai"
                        ? "Padrões de IA do quadro"
                        : "Copiar quadro"}
            </h2>
            {error && (
              <p
                role="alert"
                className="mb-3 rounded bg-[#ffebe6] p-2 text-sm text-[#ae2a19]"
              >
                {error}
              </p>
            )}
            {panel === "about" && (
              <div className="space-y-4">
                <div>
                  <h3 className="mb-1 text-sm font-bold">Descrição</h3>
                  <p className="mb-2 text-xs text-[#626f86]">
                    Explique a finalidade do quadro. Links e menções como @igor
                    aparecem em destaque.
                  </p>
                  <textarea
                    disabled={Boolean(board.closed_at)}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    maxLength={10000}
                    rows={5}
                    className="w-full resize-y rounded border border-[#8590a2] p-3 text-sm"
                    placeholder="Adicione uma descrição..."
                  />
                  {!board.closed_at && (
                    <button
                      disabled={
                        busy || description === (board.description || "")
                      }
                      onClick={saveDescription}
                      className="mt-2 rounded bg-[#0c66e4] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      Salvar descrição
                    </button>
                  )}
                </div>
                {board.description && (
                  <div className="rounded bg-[#f1f2f4] p-3 text-sm">
                    <RichText text={board.description} />
                  </div>
                )}
              </div>
            )}
            {aiEnabled && panel === "ai" && (
              <div className="space-y-5">
                <p className="text-sm text-[#626f86]">
                  Modelo, versão e esforço padrão para os cartões deste quadro. Cada cartão pode substituir esses valores nas configurações de IA do próprio cartão.
                </p>
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Projeto padrão
                  </label>
                  <p className="mb-3 text-xs text-[#626f86]">
                    Usado pelos cartões que não escolheram um projeto próprio.
                  </p>
                  <select
                    value={board.ai_default_project_id || ""}
                    onChange={(event) =>
                      void run(() =>
                        send(`/boards/${board.id}/prompt-settings`, "PATCH", {
                          ai_default_project_id: event.target.value || null,
                        }),
                      )
                    }
                    className="w-full rounded border border-[#8590a2] bg-white p-2 text-sm"
                  >
                    <option value="">Sem projeto padrão</option>
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <p className="mb-3 text-sm text-[#626f86]">
                    Configuração que prevalece sobre projeto e global, mas pode ser substituída no cartão.
                  </p>
                  <AiModelFields
                    value={board.ai_default_model}
                    inheritedValue={selectedAiProject?.ai_default_model || board.ai_global_model}
                    models={models}
                    disabled={busy}
                    onSave={async (value) => { await run(() => send(`/boards/${board.id}/prompt-settings`, "PATCH", { ai_default_model: value })); }}
                  />
                </div>
                <div>
                  <AiEffortField
                    value={board.ai_default_effort}
                    inheritedValue={selectedAiProject?.ai_default_effort || board.ai_global_effort}
                    disabled={busy}
                    onChange={async (value) => { await run(() => send(`/boards/${board.id}/prompt-settings`, "PATCH", { ai_default_effort: value })); }}
                  />
                </div>
              </div>
            )}
            {panel === "trello" && (
              <div className="space-y-4">
                <p className="text-sm text-[#626f86]">
                  Conecte o quadro e depois escolha, nas configurações de cada
                  coluna local, qual coluna do Trello será sincronizada nos
                  dois sentidos. Cartões importados recebem as etiquetas{" "}
                  <strong>trello</strong> e o nome do quadro de origem.
                </p>
                <form
                  onSubmit={async (event) => {
                    event.preventDefault();
                    if (!trelloBoardId) return;
                    if (
                      await run(() =>
                        send(`/boards/${board.id}/trello`, "POST", {
                          trello_board_id: trelloBoardId,
                        }),
                      )
                    ) {
                      setConnections(
                        await api<TrelloConnection[]>(
                          `/boards/${board.id}/trello`,
                        ),
                      );
                      await onChanged();
                    }
                  }}
                  className="flex flex-col gap-2 rounded border border-[#dfe1e6] p-3"
                >
                  <label className="text-sm font-semibold">
                    Adicionar quadro Trello
                  </label>
                  <select
                    value={trelloBoardId}
                    onChange={(event) => setTrelloBoardId(event.target.value)}
                    className="rounded border border-[#8590a2] bg-white p-2 text-sm"
                  >
                    <option value="">Selecione um quadro</option>
                    {trelloBoards.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <button
                    disabled={busy || !trelloBoardId}
                    className="self-start rounded bg-[#0c66e4] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Conectar quadro
                  </button>
                </form>
                <div className="space-y-2">
                  {connections.length === 0 && (
                    <p className="text-sm text-[#626f86]">
                      Nenhum quadro Trello conectado.
                    </p>
                  )}
                  {connections.map((connection) => (
                    <div
                      key={connection.id}
                      className="rounded border border-[#dfe1e6] p-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">
                            {connection.trello_board_name}
                          </p>
                          <p className="text-xs text-[#626f86]">
                            {connection.last_synced_at
                              ? `Última sincronização: ${new Date(connection.last_synced_at).toLocaleString("pt-BR")}`
                              : "Aguardando primeira sincronização."}
                          </p>
                          {connection.last_error && (
                            <p className="mt-1 text-xs text-[#ae2a19]">
                              {connection.last_error}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void run(async () => {
                                await send(
                                  `/boards/${board.id}/trello/sync`,
                                  "POST",
                                );
                                setConnections(
                                  await api<TrelloConnection[]>(
                                    `/boards/${board.id}/trello`,
                                  ),
                                );
                              })
                            }
                            className="rounded bg-[#f1f2f4] px-2 py-1 text-xs"
                          >
                            Sincronizar
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void run(async () => {
                                await send(
                                  `/boards/${board.id}/trello/${connection.id}`,
                                  "DELETE",
                                );
                                setConnections(
                                  await api<TrelloConnection[]>(
                                    `/boards/${board.id}/trello`,
                                  ),
                                );
                              })
                            }
                            className="rounded bg-[#ffebe6] px-2 py-1 text-xs text-[#ae2a19]"
                          >
                            Desconectar
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {panel === "activity" && (
              <div>
                <div className="mb-4 flex gap-2">
                  <button
                    onClick={() => setCommentsOnly(false)}
                    className={`rounded px-3 py-1.5 text-sm ${!commentsOnly ? "bg-[#0c66e4] text-white" : "bg-[#f1f2f4]"}`}
                  >
                    Todas
                  </button>
                  <button
                    onClick={() => setCommentsOnly(true)}
                    className={`rounded px-3 py-1.5 text-sm ${commentsOnly ? "bg-[#0c66e4] text-white" : "bg-[#f1f2f4]"}`}
                  >
                    Só comentários
                  </button>
                </div>
                <div className="max-h-[50vh] space-y-3 overflow-y-auto">
                  {activities.length === 0 && (
                    <p className="text-sm text-[#626f86]">
                      Nenhuma atividade encontrada.
                    </p>
                  )}
                  {activities.map((item) => (
                    <div
                      key={item.id}
                      className="border-b border-[#dfe1e6] pb-3 text-sm"
                    >
                      <strong>{item.actor_name}</strong>{" "}
                      <RichText text={item.body} />
                      {item.card_title && (
                        <span className="ml-1 text-[#626f86]">
                          · {item.card_title}
                        </span>
                      )}
                      <p className="mt-1 text-xs text-[#626f86]">
                        {new Date(item.created_at).toLocaleString("pt-BR")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {panel === "background" && (
              <div>
                <h3 className="mb-2 text-sm font-bold">Cores</h3>
                <div className="mb-5 grid grid-cols-4 gap-2">
                  {Object.entries(boardColors).map(([name, gradient]) => {
                    const selected = board.background === name && !board.background_image;
                    const colorLabel = boardColorLabels[name] || name;
                    return <button
                      key={name}
                      type="button"
                      title={colorLabel}
                      aria-label={`Cor ${colorLabel}`}
                      aria-pressed={selected}
                      onClick={async () => {
                        await run(async () => {
                          await send(`/boards/${board.id}`, "PATCH", {
                            background: name,
                          });
                          if (board.background_image)
                            await send(
                              `/boards/${board.id}/background`,
                              "DELETE",
                            );
                        });
                      }}
                      className={`h-16 rounded ${selected ? "ring-2 ring-[#0c66e4] ring-offset-2" : ""}`}
                      style={{ background: gradient }}
                    />;
                  })}
                </div>
                <h3 className="mb-2 text-sm font-bold">
                  Imagem do dispositivo
                </h3>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded border-2 border-dashed border-[#8590a2] p-5 text-sm hover:bg-[#f1f2f4]">
                  <ImagePlus size={18} /> Enviar imagem
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) upload(file);
                    }}
                  />
                </label>
                <p className="mt-2 text-xs text-[#626f86]">
                  PNG, JPEG ou WebP, até 1,5 MB.
                </p>
                {board.background_image && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(() =>
                        send(`/boards/${board.id}/background`, "DELETE"),
                      )
                    }
                    className="mt-4 rounded bg-[#f1f2f4] px-3 py-2 text-sm"
                  >
                    Remover imagem
                  </button>
                )}
              </div>
            )}
            {panel === "copy" && canCreateBoard && (
              <form
                onSubmit={async (event) => {
                  event.preventDefault();
                  if (!copyTitle.trim()) return;
                  setBusy(true);
                  try {
                    const copied = await send<Board>(
                      `/boards/${board.id}/copy`,
                      "POST",
                      { title: copyTitle },
                    );
                    router.push(`/board/${copied.id}`);
                  } catch (err) {
                    setError((err as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <p className="mb-3 text-sm text-[#626f86]">
                  Copia listas, cartões, etiquetas, checklist, atribuições,
                  descrição e fundo. Comentários e histórico não são copiados.
                </p>
                <label
                  htmlFor="copy-board-title"
                  className="mb-1 block text-sm font-semibold"
                >
                  Nome do novo quadro
                </label>
                <input
                  id="copy-board-title"
                  autoFocus
                  maxLength={160}
                  value={copyTitle}
                  onChange={(e) => setCopyTitle(e.target.value)}
                  className="mb-4 w-full rounded border border-[#8590a2] px-3 py-2 text-sm"
                />
                <button
                  disabled={busy || !copyTitle.trim()}
                  className="rounded bg-[#0c66e4] px-4 py-2 text-sm font-semibold text-white"
                >
                  Criar cópia
                </button>
              </form>
            )}
          </div>
        </Modal>
      )}
      {confirmationModal}
    </>
  );
}
function MenuButton({
  icon,
  label,
  onClick,
  danger = false,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded px-2 py-2 text-left hover:bg-[#f1f2f4] ${danger ? "text-[#ae2a19]" : ""}`}
    >
      {icon}
      {label}
    </button>
  );
}
