"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import type {
  Board,
  Card,
} from "@/lib/api-contract";
import {
  send,
} from "@/lib/api-client";
import {Avatar} from "./avatar";

type Run = (action: () => Promise<unknown>) => Promise<boolean>;
type Update = (
  body: Record<string, unknown>,
  undo: Record<string, unknown>,
  label: string,
) => Promise<boolean>;

const toLocal = (date: string | null) => {
  if (!date) return "";
  const value = new Date(date);
  const pad = (part: number) => String(part).padStart(2, "0");
  return (
    String(value.getFullYear()) +
    "-" +
    pad(value.getMonth() + 1) +
    "-" +
    pad(value.getDate()) +
    "T" +
    pad(value.getHours()) +
    ":" +
    pad(value.getMinutes())
  );
};

export function CardDatesPanel({
  card,
  update,
}: {
  card: Card;
  update: Update;
}) {
  const [start, setStart] = useState(toLocal(card.start_date));
  const [due, setDue] = useState(toLocal(card.due_date));
  const [reminder, setReminder] = useState(
    card.reminder_minutes === null ? "" : String(card.reminder_minutes),
  );
  const [recurrence, setRecurrence] = useState(card.recurrence || "");
  const [scheduled, setScheduled] = useState(Boolean(card.schedule));
  const [scheduleStart, setScheduleStart] = useState(
    toLocal(card.schedule?.startAt || null),
  );
  const [scheduleEnd, setScheduleEnd] = useState(
    toLocal(card.schedule?.endAt || null),
  );
  const [allDay, setAllDay] = useState(Boolean(card.schedule?.allDay));
  const [timeZone, setTimeZone] = useState(
    card.schedule?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  const [error, setError] = useState("");
  async function save() {
    if (start && due && new Date(start) > new Date(due)) {
      setError("A data inicial deve preceder o vencimento.");
      return;
    }
    if (scheduled && !scheduleStart) {
      setError("Informe o início do agendamento.");
      return;
    }
    if (
      scheduled &&
      scheduleEnd &&
      new Date(scheduleStart) > new Date(scheduleEnd)
    ) {
      setError("O fim do agendamento deve ser posterior ao início.");
      return;
    }
    const body = {
      start_date: start ? new Date(start).toISOString() : null,
      due_date: due ? new Date(due).toISOString() : null,
      reminder_minutes: due && reminder !== "" ? Number(reminder) : null,
      recurrence: due && recurrence ? recurrence : null,
      schedule: scheduled
        ? {
            startAt: new Date(scheduleStart).toISOString(),
            endAt: scheduleEnd ? new Date(scheduleEnd).toISOString() : null,
            allDay,
            timeZone,
          }
        : null,
    };
    const undo = {
      start_date: card.start_date,
      due_date: card.due_date,
      reminder_minutes: card.reminder_minutes,
      recurrence: card.recurrence,
      schedule: card.schedule || null,
    };
    if (await update(body, undo, "alterar datas")) setError("");
  }
  return (
    <div className="space-y-4 text-sm">
      <label className="block font-semibold">
        Data inicial
        <input
          type="datetime-local"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          className="mt-2 min-h-11 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2.5 text-sm font-normal text-[#172b4d]"
        />
      </label>
      <label className="block font-semibold">
        Vencimento
        <input
          type="datetime-local"
          value={due}
          onChange={(e) => setDue(e.target.value)}
          className="mt-2 min-h-11 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2.5 text-sm font-normal text-[#172b4d]"
        />
      </label>
      <label className="block font-semibold">
        Lembrete
        <select
          value={reminder}
          onChange={(e) => setReminder(e.target.value)}
          disabled={!due}
          className="mt-2 min-h-11 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2.5 text-sm font-normal text-[#172b4d]"
        >
          <option value="">Sem lembrete</option>
          <option value="0">No vencimento</option>
          <option value="5">5 minutos antes</option>
          <option value="10">10 minutos antes</option>
          <option value="15">15 minutos antes</option>
          <option value="30">30 minutos antes</option>
          <option value="60">1 hora antes</option>
          <option value="1440">1 dia antes</option>
          <option value="2880">2 dias antes</option>
          <option value="10080">1 semana antes</option>
        </select>
      </label>
      <label className="block font-semibold">
        Repetir ao concluir
        <select
          value={recurrence}
          onChange={(e) => setRecurrence(e.target.value)}
          disabled={!due}
          className="mt-2 min-h-11 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2.5 text-sm font-normal text-[#172b4d]"
        >
          <option value="">Não repetir</option>
          <option value="daily">Diariamente</option>
          <option value="weekly">Semanalmente</option>
          <option value="monthly">Mensalmente</option>
          <option value="yearly">Anualmente</option>
        </select>
      </label>
      <div className="border-t border-[#dfe1e6] pt-4">
        <label className="flex items-center gap-2 font-semibold">
          <input
            className="size-4 accent-[#0c66e4]"
            type="checkbox"
            checked={scheduled}
            onChange={(event) => setScheduled(event.target.checked)}
          />
          Exibir no calendário
        </label>
        {scheduled && (
          <div className="mt-2 space-y-2">
            <label className="flex items-center gap-2">
              <input
                className="size-4 accent-[#0c66e4]"
                type="checkbox"
                checked={allDay}
                onChange={(event) => setAllDay(event.target.checked)}
              />
              Dia inteiro
            </label>
            <label className="block font-semibold">
              Início
              <input
                type="datetime-local"
                value={scheduleStart}
                onChange={(event) => setScheduleStart(event.target.value)}
                className="mt-2 min-h-11 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2.5 text-sm font-normal text-[#172b4d]"
              />
            </label>
            <label className="block font-semibold">
              Fim
              <input
                type="datetime-local"
                value={scheduleEnd}
                onChange={(event) => setScheduleEnd(event.target.value)}
                className="mt-2 min-h-11 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2.5 text-sm font-normal text-[#172b4d]"
              />
            </label>
            <label className="block font-semibold">
              Fuso horário
              <input
                value={timeZone}
                onChange={(event) => setTimeZone(event.target.value)}
                className="mt-2 min-h-11 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-2.5 text-sm font-normal text-[#172b4d]"
              />
            </label>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="text-[#ae2a19]">
          {error}
        </p>
      )}
      <button
        onClick={() => void save()}
        className="min-h-11 w-full rounded-lg bg-[#0c66e4] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0055cc] disabled:cursor-not-allowed disabled:opacity-60"
      >
        Salvar datas
      </button>
    </div>
  );
}

export {CardLabelsPanel} from "./card-labels";

export function CardMembersPanel({
  board,
  card,
  run,
}: {
  board: Board;
  card: Card;
  run: Run;
}) {
  return (
    <div className="space-y-1 text-xs">
      {board.members?.map((member) => (
        <button
          key={member.id}
          onClick={() =>
            void run(() =>
              send(
                "/cards/" + card.id + "/assignees/" + member.id + "/toggle",
                "POST",
              ),
            )
          }
          className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-[#f1f2f4]"
        >
          <Avatar name={member.name} url={member.avatar_url} size="sm" />
          <span className="min-w-0 flex-1 truncate">{member.name}</span>
          {card.assignees?.some((current) => current.id === member.id) && (
            <Check size={15} />
          )}
        </button>
      ))}
    </div>
  );
}
