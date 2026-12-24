import type { DailyValue, DayEnergy } from '@ec/domain';

/**
 * Données importées, gardées dans ce navigateur (localStorage) en attendant le serveur et Cosmos (D8).
 * Rien n'est envoyé ailleurs. Seules les valeurs utiles sont gardées (pas d'EAN ni de numéro de compteur).
 */
export interface Stored {
  version: 1;
  production: DailyValue[];
  grid: DayEnergy[];
}

const KEY = 'ec-history-v1';
const empty = (): Stored => ({ version: 1, production: [], grid: [] });

export function load(): Stored {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const s = JSON.parse(raw) as Stored;
    return s.version === 1 ? s : empty();
  } catch {
    return empty();
  }
}

export function save(s: Stored): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Stockage indisponible (navigation privée) : les données restent en mémoire pour cette visite.
  }
}

/** Remplace les jours déjà connus par ceux du nouvel import. */
export function upsert<T extends { date: string }>(old: readonly T[], next: readonly T[]): T[] {
  const map = new Map(old.map((d) => [d.date, d]));
  for (const d of next) map.set(d.date, d);
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export const clear = (): Stored => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // rien à faire
  }
  return empty();
};
