/** Resource counters of a single completed command, from Linux wait4 via GNU time.
 * CPU includes waited-for descendants; peak RSS is the maximum reported for a process,
 * not simultaneous memory across the process tree. Filesystem counters are kernel I/O
 * operations, not byte counts. The CPU precision is 10 milliseconds. */
export type ProcessResourceReceipt = {
  source: 'linux-command-rusage';
  userCpuMs: number;
  systemCpuMs: number;
  peakRssKiB: number;
  filesystemInputs: number;
  filesystemOutputs: number;
};

const fields = ['userCpuMs','systemCpuMs','peakRssKiB','filesystemInputs','filesystemOutputs'] as const;
export function isProcessResourceReceipt(value: unknown): value is ProcessResourceReceipt {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return row.source === 'linux-command-rusage' && Object.keys(row).length === fields.length + 1 &&
    fields.every(key => typeof row[key] === 'number' && Number.isSafeInteger(row[key]) && Number(row[key]) >= 0 && Number(row[key]) <= 1_000_000_000) &&
    Number(row.userCpuMs) % 10 === 0 && Number(row.systemCpuMs) % 10 === 0 && Number(row.peakRssKiB) > 0;
}

export function parseProcessResources(text: string): ProcessResourceReceipt | undefined {
  const match = /^(\d{1,7}[.,]\d{2}) (\d{1,7}[.,]\d{2}) (\d{1,10}) (\d{1,10}) (\d{1,10})$/.exec(text.trim());
  if (!match) return undefined;
  const cpuMs = (value: string) => Math.round(Number(value.replace(',', '.')) * 1000);
  const receipt: ProcessResourceReceipt = {
    source: 'linux-command-rusage', userCpuMs: cpuMs(match[1]), systemCpuMs: cpuMs(match[2]),
    peakRssKiB: Number(match[3]), filesystemInputs: Number(match[4]), filesystemOutputs: Number(match[5]),
  };
  return isProcessResourceReceipt(receipt) ? receipt : undefined;
}
