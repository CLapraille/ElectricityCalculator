import type { IsoDate } from '../dates.ts';

/** Un quart d'heure du compteur communicant, en heure belge (« aaaa-mm-jjThh:mm », début du quart d'heure). */
export interface QuarterHour {
  start: string;
  offtakeKwh: number;
  injectionKwh: number;
}

const toIso = (d: string): IsoDate | null => {
  // Export ORES : jj-mm-aa ; on accepte aussi jj/mm/aaaa.
  const m = /^(\d{2})[-/](\d{2})[-/](\d{2}|\d{4})$/.exec(d.trim());
  if (!m) return null;
  const y = m[3]!.length === 2 ? `20${m[3]}` : m[3]!;
  return `${y}-${m[2]}-${m[1]}`;
};

/**
 * Export ORES « Rapport » (CSV, séparateur virgule ou point-virgule, une ligne par quart d'heure et par registre).
 * Colonnes : Du (date), De (heure), Au (date), À (heure), EAN, Compteur, Registre, Volume (kWh).
 * Registre « Prélèvement » ou « Injection » (l'accent peut être mal décodé : on ne regarde que le début du mot).
 */
export function parseOresQuarterHours(text: string): QuarterHour[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '');
  if (lines.length === 0) return [];
  const sep = (lines[0]!.match(/;/g)?.length ?? 0) > (lines[0]!.match(/,/g)?.length ?? 0) ? ';' : ',';
  const head = lines[0]!.split(sep).map((c) => c.trim().toLowerCase());
  const iReg = head.findIndex((c) => c.startsWith('registre'));
  const iVol = head.findIndex((c) => c.startsWith('volume'));
  if (iReg < 0 || iVol < 0) throw new Error('Export ORES : colonnes « Registre » et « Volume » introuvables');
  const byStart = new Map<string, QuarterHour>();
  for (const line of lines.slice(1)) {
    const c = line.split(sep);
    const date = toIso(c[0] ?? '');
    const time = /^(\d{2}):(\d{2})/.exec((c[1] ?? '').trim());
    if (!date || !time) continue;
    const reg = (c[iReg] ?? '').trim().toLowerCase();
    const kwh = Number((c[iVol] ?? '').trim().replace(',', '.'));
    if (!Number.isFinite(kwh)) continue;
    const start = `${date}T${time[1]}:${time[2]}`;
    const q = byStart.get(start) ?? { start, offtakeKwh: 0, injectionKwh: 0 };
    if (reg.startsWith('pr')) q.offtakeKwh += kwh;
    else if (reg.startsWith('inj')) q.injectionKwh += kwh;
    else continue;
    byStart.set(start, q);
  }
  return [...byStart.values()].sort((a, b) => a.start.localeCompare(b.start));
}
