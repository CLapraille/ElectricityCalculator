import type { IsoDate } from '../dates.ts';
import type { QuarterHour } from './ores.ts';
import type { DailyValue } from './zcs.ts';

/** Bilan d'un jour. Une valeur absente (undefined) n'est pas connue pour ce jour, ce qui n'est pas zéro. */
export interface DayEnergy {
  date: IsoDate;
  productionKwh?: number;
  offtakeKwh?: number;
  injectionKwh?: number;
  /** Puissance de nuit (1 h – 6 h) : médiane des quarts d'heure, en kW. */
  nightKw?: number;
  /** Nombre de quarts d'heure du compteur ce jour-là (96 un jour complet, 92/100 aux changements d'heure). */
  quarterHours?: number;
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Agrège les quarts d'heure ORES par jour (heure belge), avec la puissance médiane de nuit. */
export function daysFromQuarterHours(qh: readonly QuarterHour[]): DayEnergy[] {
  const map = new Map<IsoDate, { off: number; inj: number; n: number; night: number[] }>();
  for (const q of qh) {
    const date = q.start.slice(0, 10);
    const hour = Number(q.start.slice(11, 13));
    const d = map.get(date) ?? { off: 0, inj: 0, n: 0, night: [] };
    d.off += q.offtakeKwh;
    d.inj += q.injectionKwh;
    d.n += 1;
    if (hour >= 1 && hour < 6) d.night.push(q.offtakeKwh * 4);
    map.set(date, d);
  }
  return [...map]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, d]) => ({
      date,
      offtakeKwh: d.off,
      injectionKwh: d.inj,
      quarterHours: d.n,
      ...(d.night.length ? { nightKw: median(d.night) } : {}),
    }));
}

/** Réunit la production (onduleur) et le réseau (compteur) jour par jour. Les imports plus récents remplacent les anciens. */
export function mergeDays(production: readonly DailyValue[], grid: readonly DayEnergy[]): DayEnergy[] {
  const map = new Map<IsoDate, DayEnergy>();
  for (const p of production) map.set(p.date, { ...map.get(p.date), date: p.date, productionKwh: p.kwh });
  for (const g of grid) map.set(g.date, { ...map.get(g.date), ...g });
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Consommation de la maison = production + prélèvement − injection, seulement si les trois sont connus. */
export const consumptionKwh = (d: DayEnergy): number | undefined =>
  d.productionKwh !== undefined && d.offtakeKwh !== undefined && d.injectionKwh !== undefined
    ? d.productionKwh + d.offtakeKwh - d.injectionKwh
    : undefined;

export interface Totals {
  days: number;
  productionKwh?: number;
  offtakeKwh?: number;
  injectionKwh?: number;
  consumptionKwh?: number;
  /** Jours où chaque grandeur est connue : un total partiel doit se signaler comme tel. */
  known: { production: number; grid: number; consumption: number };
}

export function totals(days: readonly DayEnergy[]): Totals {
  const sum = (f: (d: DayEnergy) => number | undefined) => {
    const v = days.map(f).filter((x): x is number => x !== undefined);
    return v.length ? { n: v.length, s: v.reduce((a, b) => a + b, 0) } : { n: 0, s: undefined };
  };
  const p = sum((d) => d.productionKwh);
  const o = sum((d) => d.offtakeKwh);
  const i = sum((d) => d.injectionKwh);
  const c = sum(consumptionKwh);
  return {
    days: days.length,
    ...(p.s !== undefined ? { productionKwh: p.s } : {}),
    ...(o.s !== undefined ? { offtakeKwh: o.s } : {}),
    ...(i.s !== undefined ? { injectionKwh: i.s } : {}),
    ...(c.s !== undefined ? { consumptionKwh: c.s } : {}),
    known: { production: p.n, grid: o.n, consumption: c.n },
  };
}

/** Regroupe par clé (mois « aaaa-mm », année « aaaa ») en gardant l'ordre chronologique. */
export function groupBy(
  days: readonly DayEnergy[],
  key: (d: DayEnergy) => string,
): { key: string; days: DayEnergy[] }[] {
  const map = new Map<string, DayEnergy[]>();
  for (const d of days) map.set(key(d), [...(map.get(key(d)) ?? []), d]);
  return [...map].sort(([a], [b]) => a.localeCompare(b)).map(([k, ds]) => ({ key: k, days: ds }));
}

export const byMonth = (days: readonly DayEnergy[]) => groupBy(days, (d) => d.date.slice(0, 7));
export const byYear = (days: readonly DayEnergy[]) => groupBy(days, (d) => d.date.slice(0, 4));

/** Semaines d'un mois : blocs de 7 jours à partir du 1er (1–7, 8–14, 15–21, 22–28, 29–fin), décision D20. */
export function weeksOfMonth(
  monthDays: readonly DayEnergy[],
): { week: number; from: number; to: number; days: DayEnergy[] }[] {
  const out = new Map<number, DayEnergy[]>();
  for (const d of monthDays) {
    const week = Math.floor((Number(d.date.slice(8, 10)) - 1) / 7) + 1;
    out.set(week, [...(out.get(week) ?? []), d]);
  }
  return [...out]
    .sort(([a], [b]) => a - b)
    .map(([week, days]) => ({
      week,
      from: (week - 1) * 7 + 1,
      to: Math.max(...days.map((d) => Number(d.date.slice(8, 10)))),
      days,
    }));
}

export interface MonthToDate {
  month: string;
  day: number;
  current: number;
  previousToDate: number;
  previousFullMonth: number;
  /** Écart du mois en cours sur l'an passé à la même date, en fraction (0,12 = +12 %). */
  change: number;
}

/**
 * Barre de progression du mois (D20) : cumul du mois en cours jusqu'à `today` inclus, comparé au même mois de l'an
 * passé à la même date et à son total complet. Undefined si l'an passé n'a pas de données pour cette grandeur.
 */
export function monthToDate(
  days: readonly DayEnergy[],
  today: IsoDate,
  value: (d: DayEnergy) => number | undefined,
): MonthToDate | undefined {
  const month = today.slice(0, 7);
  const day = Number(today.slice(8, 10));
  const prevMonth = `${Number(month.slice(0, 4)) - 1}${month.slice(4)}`;
  const sum = (ds: DayEnergy[]) => ds.reduce((s, d) => s + (value(d) ?? 0), 0);
  const cur = days.filter(
    (d) => d.date.startsWith(month) && Number(d.date.slice(8, 10)) <= day && value(d) !== undefined,
  );
  const prev = days.filter((d) => d.date.startsWith(prevMonth) && value(d) !== undefined);
  if (prev.length === 0 || cur.length === 0) return undefined;
  const prevToDate = prev.filter((d) => Number(d.date.slice(8, 10)) <= day);
  const previousToDate = sum(prevToDate);
  const current = sum(cur);
  return {
    month,
    day,
    current,
    previousToDate,
    previousFullMonth: sum(prev),
    change: previousToDate > 0 ? current / previousToDate - 1 : 0,
  };
}
