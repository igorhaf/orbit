/** SQL aliases come from source code; refuse unsafe interpolation even there. */
export function cardRevisionFreshnessSql(runAlias = 'r', cardAlias = 'c'): string {
  for (const alias of [runAlias, cardAlias]) {
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(alias)) throw new Error('Alias SQL de revisão inválido.');
  }
  return `CASE WHEN ${runAlias}.card_revision IS NULL OR ${cardAlias}.card_revision IS NULL THEN 'unversioned' WHEN ${runAlias}.card_revision <> ${cardAlias}.card_revision THEN 'stale' WHEN ${runAlias}.status IN ('queued','running','waiting_answer') THEN 'pending' ELSE 'current' END`;
}
