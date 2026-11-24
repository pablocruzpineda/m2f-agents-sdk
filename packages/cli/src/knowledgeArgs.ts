/**
 * Argument parsing for the knowledge search / analyze / mentions commands —
 * pure, so the CLI's tests can check it without a network.
 */

import type { KnowledgeAnalysisByMonth, KnowledgeAnalysisCross } from '@mind2flow/agents-sdk';

/** "--field motivo:por qué no compró" → { name: 'motivo', description: 'por qué no compró' }. */
export function parseFields(raw: string[] | undefined): Array<{ name: string; description?: string }> {
  return (raw ?? [])
    .map((entry) => {
      const at = entry.indexOf(':');
      const name = (at === -1 ? entry : entry.slice(0, at)).trim();
      const description = at === -1 ? '' : entry.slice(at + 1).trim();
      return description ? { name, description } : { name };
    })
    .filter((f) => f.name.length > 0);
}

/**
 * --options "brand=BMW|Audi|Otro" (repeatable) → each named field gets those options.
 * A field named in --options must also be a --field.
 */
export function withOptions(
  fields: Array<{ name: string; description?: string }>,
  raw: string[] | undefined
): Array<{ name: string; description?: string; options?: string[] }> {
  const byField = new Map<string, string[]>();
  for (const entry of raw ?? []) {
    const at = entry.indexOf('=');
    const name = at === -1 ? '' : entry.slice(0, at).trim();
    const options = (at === -1 ? '' : entry.slice(at + 1)).split('|').map((o) => o.trim()).filter(Boolean);
    if (!name || !options.length) throw new Error('--options goes like --options "brand=BMW|Audi|Other"');
    if (!fields.some((f) => f.name === name)) throw new Error(`--options names "${name}", which is not one of the --field names`);
    byField.set(name, options);
  }
  return fields.map((f) => (byField.has(f.name) ? { ...f, options: byField.get(f.name) } : f));
}

/**
 * --empty "fault=Not reported|None" (repeatable) → which of a field's --options mean "nothing to count".
 * The field needs --options, and every value must be one of them.
 */
export function withEmpty(
  fields: Array<{ name: string; description?: string; options?: string[] }>,
  raw: string[] | undefined
): Array<{ name: string; description?: string; options?: string[]; empty?: string[] }> {
  const byField = new Map<string, string[]>();
  for (const entry of raw ?? []) {
    const at = entry.indexOf('=');
    const name = at === -1 ? '' : entry.slice(0, at).trim();
    const empty = (at === -1 ? '' : entry.slice(at + 1)).split('|').map((o) => o.trim()).filter(Boolean);
    if (!name || !empty.length) throw new Error('--empty goes like --empty "fault=Not reported"');
    const field = fields.find((f) => f.name === name);
    if (!field?.options?.length) throw new Error(`--empty names "${name}", which has no --options`);
    const options = new Set(field.options.map((o) => o.toLowerCase()));
    const unknown = empty.filter((e) => !options.has(e.toLowerCase()));
    if (unknown.length) throw new Error(`--empty for "${name}": ${unknown.join(', ')} is not one of its --options`);
    byField.set(name, empty);
  }
  return fields.map((f) => (byField.has(f.name) ? { ...f, empty: byField.get(f.name) } : f));
}

/** What each field's catch-all held, as text: "Inside Other · reason: shipping (3), sizes (2)". */
export function othersLines(others: Record<string, Array<{ value: string; items: number }>> | undefined): string[] {
  return Object.entries(others ?? {})
    .filter(([, values]) => values.length)
    .map(([field, values]) => `Inside the catch-all · ${field}: ${values.map((v) => `${v.value} (${v.items})`).join(', ')}`);
}

/** A date the user typed ("2026-11-01" or a full ISO time) → ISO with an offset, as the API requires. */
export function isoDate(value: string | undefined, name: string): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(parsed.getTime())) throw new Error(`${name} must be a date like 2026-11-01 or 2026-11-01T15:00:00Z`);
  return parsed.toISOString();
}

/** --missing / --found → the API's in_catalogue; neither → undefined; both → an error. */
export function catalogueFilter(opts: { missing?: boolean; found?: boolean }): boolean | undefined {
  if (opts.missing && opts.found) throw new Error('Use --missing or --found, not both');
  if (opts.missing) return false;
  if (opts.found) return true;
  return undefined;
}

/** Repeatable option collector for commander. */
export const collect = (value: string, previous: string[] = []): string[] => [...previous, value];

/** The catalogue column of `mentions`: "yes CN-1", "close CN-2 — why", "NO", or empty without --compare. */
export function catalogueCell(c: { match: string; products?: Array<{ name: string }>; why?: string | null } | undefined): string {
  if (!c) return '';
  const names = (c.products ?? []).map((p) => p.name).join(', ');
  if (c.match === 'yes') return names ? `yes ${names}` : 'yes';
  if (c.match === 'close') return `close${names ? ` ${names}` : ''}${c.why ? ` — ${c.why}` : ''}`;
  if (c.match === 'no') return 'NO';
  return '?';
}

/** --budget "0.50" → 0.5; a number above zero, or an error. */
export function budgetOf(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw new Error('--budget must be a number of USD above 0, e.g. --budget 0.50');
  return n;
}

/** One line for a background analysis: "an_… running · batch 12/30 · USD 0.0412 of ~0.11". */
export function analysisLine(s: {
  id: string; status: string; estimate?: { usd?: number } | null;
  progress?: { batches_done?: number; batches_total?: number; spent_usd?: number } | null; cancel_requested?: boolean;
}): string {
  const p = s.progress ?? {};
  const est = s.estimate?.usd !== undefined ? ` of ~${s.estimate.usd}` : '';
  const batches = p.batches_total ? ` · batch ${p.batches_done ?? 0}/${p.batches_total}` : '';
  return `${s.id} ${s.status}${s.cancel_requested ? ' (cancel requested)' : ''}${batches} · USD ${p.spent_usd ?? 0}${est}`;
}

/** The cross table as text: "reason × brand" then one line per answer with its split. */
export function crossLines(cross: KnowledgeAnalysisCross | undefined): string[] {
  if (!cross || !cross.columns.length) return [];
  const lines: string[] = [];
  for (const [field, rows] of Object.entries(cross.tables)) {
    if (!rows.length) continue;
    lines.push('', `${field} × ${cross.by}:`);
    for (const row of rows.slice(0, 15)) {
      lines.push(`  ${row.items}  ${row.value} — ${row.by.map((b) => `${b.value} ${b.items}`).join(', ')}`);
    }
  }
  if (cross.without_value) lines.push(`  (${cross.without_value} items named no ${cross.by})`);
  return lines;
}

/** Monthly counts as text: one line per value, its count in each month. */
export function monthLines(byMonth: KnowledgeAnalysisByMonth | undefined): string[] {
  if (!byMonth || !byMonth.months.length) return [];
  const header = byMonth.months.map((m) => m.month).join('  ');
  const lines: string[] = [];
  for (const [field, series] of Object.entries(byMonth.fields)) {
    if (!series.length) continue;
    lines.push('', `${field} by month (${header}):`);
    for (const s of series.slice(0, 15)) lines.push(`  ${s.months.map((m) => String(m.items)).join(' → ')}  ${s.value}`);
  }
  return lines;
}
