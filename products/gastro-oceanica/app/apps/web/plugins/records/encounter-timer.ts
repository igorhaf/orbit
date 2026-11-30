export type EncounterVersionStamp = {
  revision: number;
  state: string;
  created_at: string;
};

export function encounterElapsedMs(
  versions: EncounterVersionStamp[],
  currentState: string,
  now = Date.now(),
): number | null {
  const ordered = [...versions]
    .filter(version => Number.isInteger(version.revision) && Number.isFinite(Date.parse(version.created_at)))
    .sort((left, right) => left.revision - right.revision);
  const started = ordered.find(version => version.state === "in_progress");
  if (!started || currentState !== "in_progress" && currentState !== "completed") return null;
  const startAt = Date.parse(started.created_at);
  const completed = currentState === "completed"
    ? ordered.find(version => version.state === "completed")
    : undefined;
  if (currentState === "completed" && !completed) return null;
  const endAt = completed ? Date.parse(completed.created_at) : now;
  return endAt >= startAt ? endAt - startAt : null;
}

export function formatEncounterElapsed(milliseconds: number): string {
  const totalSeconds = Math.floor(Math.max(0, milliseconds) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
