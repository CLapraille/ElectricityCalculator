export const kwh = (v: number | undefined, digits = 0): string =>
  v === undefined
    ? '—'
    : v.toLocaleString('fr-BE', { minimumFractionDigits: digits, maximumFractionDigits: digits });

const MONTHS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];
export const monthLabel = (ym: string): string => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
export const monthShort = (ym: string): string => MONTHS[Number(ym.slice(5, 7)) - 1]!;
export const dayLabel = (iso: string): string =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('fr-BE', {
    weekday: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
export const dateFr = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** Date du jour dans le fuseau du navigateur (jamais toISOString, qui donne la date UTC). */
export function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
