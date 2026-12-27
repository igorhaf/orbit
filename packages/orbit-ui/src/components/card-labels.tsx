"use client";

import {useState, type ReactNode} from "react";
import {Check,Pencil,Search,Trash2,X} from "lucide-react";
import type { Board, Card, Label } from "@/lib/api-contract";
import { labelColors, labelTextColor } from "@/lib/view-helpers";
import { send } from "@/lib/api-client";
import {Modal, useConfirmModal} from "./modal";

type Run=(action:()=>Promise<unknown>)=>Promise<boolean>;

export function CardLabelsPanel({
  board,
  card,
  run,
  busy = false,
  labelCaption,
  renderLabel,
  onClose,
}: {
  board: Board;
  card: Card;
  run: Run;
  busy?: boolean;
  labelCaption?: (label: Label) => string;
  renderLabel?: (label: Label) => ReactNode;
  onClose: () => void;
}) {
  const { confirm, confirmationModal } = useConfirmModal();
  const [name, setName] = useState("");
  const [color, setColor] = useState("green");
  const [editing, setEditing] = useState<Label | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const colors = Object.entries(labelColors).filter(([key]) => !key.endsWith("_light") && !key.endsWith("_dark") && key !== "none");
  async function action(work: () => Promise<unknown>) {
    if (await run(work)) setError("");
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (name.trim().length > 100) {
      setError("O nome deve ter até 100 caracteres.");
      return;
    }
    const path = "/boards/" + board.id + "/labels" + (editing ? "/" + editing.id : "");
    const success = await run(async () => {
      if (editing) return send(path, "PATCH", { name: name.trim(), color });
      const label = await send<Label>(path, "POST", { name: name.trim(), color });
      await send("/cards/" + card.id + "/labels/" + label.id + "/toggle", "POST");
    });
    if (success) {
      setEditing(null);
      setName("");
      setColor("green");
      setError("");
      setEditorOpen(false);
    }
  }
  function closeEditor() {
    setEditorOpen(false);
    setEditing(null);
    setName("");
    setColor("green");
    setError("");
  }
  const selectedIds = new Set(card.labels?.map((label) => label.id) || []);
  const term = query.trim().toLocaleLowerCase();
  const filteredLabels = (board.labels || []).filter(label =>
    label.name.toLocaleLowerCase().includes(term) || labelCaption?.(label).toLocaleLowerCase().includes(term));
  return (
    <>
    <Modal ariaLabel="Etiquetas do cartão" onClose={onClose}>
    <div className="space-y-5 p-6 text-sm sm:p-8">
      <div className="border-b border-[#dfe1e6] pb-4"><h2 className="pr-12 text-xl font-bold">Etiquetas</h2><p className="mt-2 text-sm text-[#626f86]">Selecione, renomeie ou crie etiquetas.</p></div>
      {!editorOpen ? <>
        <label className="relative block">
          <Search size={18} className="absolute left-3 top-3 text-[#626f86]" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar etiquetas..." className="min-h-11 w-full rounded-lg border border-[#8590a2] bg-white py-2.5 pl-10 pr-3 text-sm text-[#172b4d] outline-none focus:border-[#0c66e4]" />
        </label>
        <div className="max-h-72 space-y-2 overflow-y-auto">
        {filteredLabels.map((label) => (
          <div key={label.id} className="group flex items-center gap-1">
            <button
              type="button"
              disabled={busy}
              aria-pressed={selectedIds.has(label.id)}
              onClick={() =>
                void action(() =>
                  send(
                    "/cards/" + card.id + "/labels/" + label.id + "/toggle",
                    "POST",
                  ),
                )
              }
              className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1.5 text-left hover:bg-[#f1f2f4] disabled:opacity-60"
            >
              {renderLabel ? <span className="min-w-0 flex-1">{renderLabel(label)}</span> : <span className="flex min-h-10 min-w-0 flex-1 items-center rounded-lg px-4 font-semibold" style={{ background: labelColors[label.color] || label.color, color: labelTextColor(label.color) }}>{label.name || <span className="opacity-60">Sem nome</span>}</span>}
              <span className="flex h-6 w-6 shrink-0 items-center justify-center">{selectedIds.has(label.id) && <Check size={18} />}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              title="Editar etiqueta"
              onClick={() => {
                setEditing(label);
                setName(label.name);
                setColor(label.color);
                setError("");
                setEditorOpen(true);
              }}
              className="rounded-lg p-2.5 text-[#626f86] hover:bg-[#e9eaed] hover:text-[#172b4d] focus:opacity-100"
            >
              <Pencil size={17} />
            </button>
          </div>
        ))}
        {filteredLabels.length === 0 && <p className="px-2 py-3 text-center text-[#626f86]">{query ? "Nenhuma etiqueta encontrada." : "Nenhuma etiqueta criada neste quadro."}</p>}
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setEditing(null);
          setName("");
          setColor("green");
          setError("");
          setEditorOpen(true);
        }}
        className="min-h-11 w-full rounded-lg bg-[#e9eaed] py-2.5 text-sm font-semibold transition-colors hover:bg-[#dfe1e6] disabled:opacity-60"
      >
        Criar uma nova etiqueta
      </button>
      </> : <form onSubmit={save} className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold">{editing ? "Editar etiqueta" : "Criar etiqueta"}</h3>
            <button type="button" onClick={closeEditor} aria-label="Voltar para etiquetas" className="rounded p-1 hover:bg-[#e9eaed]"><X size={16} /></button>
          </div>
          <div className="rounded-lg px-4 py-3 text-center text-sm font-semibold" style={{ background: labelColors[color] || color, color: labelTextColor(color) }}>{name.trim() || "Prévia da etiqueta"}</div>
          <label className="block font-semibold">
            Nome da etiqueta
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              placeholder="Digite um nome (opcional)"
              className="mt-2 min-h-11 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2.5 text-sm font-normal text-[#172b4d]"
            />
          </label>
          <fieldset>
            <legend className="mb-2 font-semibold">Selecione uma cor</legend>
            <div className="grid grid-cols-5 gap-2">
              {colors.map(([key, hex]) => (
                <button
                  type="button"
                  title={key}
                  aria-label={`Cor ${key}`}
                  aria-pressed={color === key}
                  key={key}
                  onClick={() => setColor(key)}
                  className={"h-10 rounded-lg " + (color === key ? "ring-2 ring-[#0c66e4] ring-offset-2" : "hover:brightness-90")}
                  style={{ background: hex }}
                />
              ))}
            </div>
          </fieldset>
          {error && <p role="alert" className="text-sm text-[#ae2a19]">{error}</p>}
          <div className="flex items-center justify-between gap-2">
            {editing ? <button type="button" disabled={busy} onClick={() => confirm({ title: "Excluir etiqueta", description: "Excluir esta etiqueta do quadro e removê-la dos cartões?", confirmLabel: "Excluir" }, async () => { const removed = await run(() => send("/boards/" + board.id + "/labels/" + editing.id, "DELETE")); if (removed) closeEditor(); })} className="inline-flex items-center gap-1 rounded px-2 py-2 text-[#ae2a19] hover:bg-[#ffebe6]"><Trash2 size={14} />Excluir</button> : <span />}
            <div className="flex gap-2">
              <button type="button" onClick={closeEditor} className="min-h-11 rounded-lg px-4 py-2.5 text-sm font-semibold hover:bg-[#f1f2f4]">Cancelar</button>
              <button disabled={busy} className="min-h-11 rounded-lg bg-[#0c66e4] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
                {editing ? "Salvar" : "Criar e adicionar"}
              </button>
            </div>
          </div>
        </form>}
    </div>
    {confirmationModal}
    </Modal>
    </>
  );
}
