import type { IsoDate } from '../dates.ts';

export interface DailyValue {
  date: IsoDate;
  kwh: number;
}

/**
 * Production journalière d'un rapport « report-aggregate » du portail ZCS Azzurro (une ligne par jour).
 * Colonnes attendues : « Date » (aaaa-mm-jj) et « Daily Production (kwh) ». L'ordre des lignes n'importe pas.
 */
export function parseZcsReport(rows: readonly string[][]): DailyValue[] {
  const header = rows.findIndex((r) => r.some((c) => /^date$/i.test(c.trim())));
  if (header < 0) throw new Error('Rapport ZCS : colonne « Date » introuvable');
  const h = rows[header]!.map((c) => c.trim().toLowerCase());
  const iDate = h.indexOf('date');
  const iProd = h.findIndex((c) => c.startsWith('daily production'));
  if (iProd < 0) throw new Error('Rapport ZCS : colonne « Daily Production (kwh) » introuvable');
  const out: DailyValue[] = [];
  for (const r of rows.slice(header + 1)) {
    const date = (r[iDate] ?? '').trim();
    const raw = (r[iProd] ?? '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || raw === '') continue;
    const kwh = Number(raw.replace(',', '.'));
    if (Number.isFinite(kwh) && kwh >= 0) out.push({ date, kwh });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
