import { describe, expect, it } from 'vitest';
import { parseOresQuarterHours } from './ores.ts';
import {
  byMonth,
  consumptionKwh,
  daysFromQuarterHours,
  mergeDays,
  monthToDate,
  totals,
  weeksOfMonth,
} from './series.ts';
import { sharedStrings, sheetRows } from './xlsx.ts';
import { parseZcsReport } from './zcs.ts';

describe('rapport onduleur ZCS (.xlsx)', () => {
  const sst =
    '<sst><si><t>Serial</t></si><si><t>Date</t></si><si><t>Daily Production (kwh)</t></si><si><t>X1</t></si>' +
    '<si><t>2025-11-30</t></si><si><t>2.75</t></si><si><t>2025-11-29</t></si><si><t>1.79</t></si></sst>';
  const sheet =
    '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>' +
    '<row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2" t="s"><v>4</v></c><c r="C2" t="s"><v>5</v></c></row>' +
    '<row r="3"><c r="A3" t="s"><v>3</v></c><c r="B3" t="s"><v>6</v></c><c r="C3" t="s"><v>7</v></c><c r="I3"/></row>' +
    '<row r="4"><c r="A4" t="s"><v>3</v></c><c r="B4" t="inlineStr"><is><t>2025-11-28</t></is></c><c r="C4"><v>13.4</v></c></row>' +
    '</sheetData>';

  it('lit les chaînes partagées, le texte en ligne et les nombres', () => {
    const rows = sheetRows(sheet, sharedStrings(sst));
    expect(rows[0]).toEqual(['Serial', 'Date', 'Daily Production (kwh)']);
    expect(rows[3]).toEqual(['X1', '2025-11-28', '13.4']);
  });

  it('donne la production par jour, triée', () => {
    expect(parseZcsReport(sheetRows(sheet, sharedStrings(sst)))).toEqual([
      { date: '2025-11-28', kwh: 13.4 },
      { date: '2025-11-29', kwh: 1.79 },
      { date: '2025-11-30', kwh: 2.75 },
    ]);
  });

  it('refuse un fichier sans colonne de production', () => {
    expect(() =>
      parseZcsReport([
        ['Date', 'Autre'],
        ['2025-11-30', '1'],
      ]),
    ).toThrow(/Daily Production/);
  });
});

describe('export ORES (quarts d’heure)', () => {
  const csv = [
    'Du (date),De (heure),Au (date),\uFFFD (heure),EAN,Compteur,Registre,Volume',
    "27-11-26,00:15:00,27-11-26,00:30:00,'5414',M1,Injection,0",
    "27-11-26,00:15:00,27-11-26,00:30:00,'5414',M1,Pr\uFFFDl\uFFFDvement,0.10300000000000864",
    "27-11-26,02:00:00,27-11-26,02:15:00,'5414',M1,Prélèvement,0.07",
    "27-11-26,12:00:00,27-11-26,12:15:00,'5414',M1,Injection,0.5",
    "27-11-26,12:00:00,27-11-26,12:15:00,'5414',M1,Prélèvement,0",
    "28-11-26,03:00:00,28-11-26,03:15:00,'5414',M1,Prélèvement,0.06",
  ].join('\r\n');

  it('réunit prélèvement et injection par quart d’heure, même avec des accents mal décodés', () => {
    const qh = parseOresQuarterHours(csv);
    expect(qh).toHaveLength(4);
    expect(qh[0]).toEqual({ start: '2026-11-27T00:15', offtakeKwh: 0.10300000000000864, injectionKwh: 0 });
    expect(qh[2]).toEqual({ start: '2026-11-27T12:00', offtakeKwh: 0, injectionKwh: 0.5 });
  });

  it('accepte le point-virgule et la virgule décimale', () => {
    const qh = parseOresQuarterHours(
      'Du;De;Au;A;EAN;Compteur;Registre;Volume\n27-11-26;01:00:00;x;x;x;x;Prélèvement;0,25',
    );
    expect(qh).toEqual([{ start: '2026-11-27T01:00', offtakeKwh: 0.25, injectionKwh: 0 }]);
  });

  it('agrège par jour avec la puissance de nuit (1 h – 6 h)', () => {
    const days = daysFromQuarterHours(parseOresQuarterHours(csv));
    expect(days.map((d) => d.date)).toEqual(['2026-11-27', '2026-11-28']);
    expect(days[0]!.offtakeKwh).toBeCloseTo(0.173, 9);
    expect(days[0]!.injectionKwh).toBe(0.5);
    expect(days[0]!.nightKw).toBeCloseTo(0.28, 9);
    expect(days[1]!.nightKw).toBeCloseTo(0.24, 9);
  });
});

describe('séries journalières', () => {
  const days = mergeDays(
    [
      { date: '2025-12-01', kwh: 4 },
      { date: '2025-12-02', kwh: 6 },
      { date: '2025-12-20', kwh: 10 },
      { date: '2026-12-01', kwh: 5 },
      { date: '2026-12-02', kwh: 7 },
    ],
    [
      { date: '2026-12-01', offtakeKwh: 20, injectionKwh: 1, quarterHours: 96 },
      { date: '2026-12-03', offtakeKwh: 18, injectionKwh: 0, quarterHours: 96 },
    ],
  );

  it('fusionne production et réseau ; la consommation n’existe que si tout est connu', () => {
    const d1 = days.find((d) => d.date === '2026-12-01')!;
    expect(consumptionKwh(d1)).toBe(24);
    expect(consumptionKwh(days.find((d) => d.date === '2026-12-02')!)).toBeUndefined();
    expect(consumptionKwh(days.find((d) => d.date === '2026-12-03')!)).toBeUndefined();
  });

  it('totalise en signalant les jours connus', () => {
    const t = totals(days.filter((d) => d.date.startsWith('2026-12')));
    expect(t).toMatchObject({ productionKwh: 12, offtakeKwh: 38, injectionKwh: 1, consumptionKwh: 24 });
    expect(t.known).toEqual({ production: 2, grid: 2, consumption: 1 });
  });

  it('découpe un mois en semaines de 7 jours depuis le 1er', () => {
    const month = Array.from({ length: 31 }, (_, i) => ({
      date: `2026-07-${String(i + 1).padStart(2, '0')}`,
    }));
    expect(weeksOfMonth(month).map((w) => [w.week, w.from, w.to, w.days.length])).toEqual([
      [1, 1, 7, 7],
      [2, 8, 14, 7],
      [3, 15, 21, 7],
      [4, 22, 28, 7],
      [5, 29, 31, 3],
    ]);
    expect(byMonth(days).map((m) => m.key)).toEqual(['2025-12', '2026-12']);
  });

  it('compare le mois en cours à l’an passé à la même date', () => {
    const m = monthToDate(days, '2026-12-02', (d) => d.productionKwh)!;
    expect(m).toMatchObject({
      month: '2026-12',
      day: 2,
      current: 12,
      previousToDate: 10,
      previousFullMonth: 20,
    });
    expect(m.change).toBeCloseTo(0.2, 9);
    expect(monthToDate(days, '2026-12-02', (d) => d.offtakeKwh)).toBeUndefined();
    // Un mois en cours sans production importée n'est pas comparé (pas de « −100 % »).
    const gridOnly = mergeDays(
      [{ date: '2025-12-01', kwh: 4 }],
      [{ date: '2026-12-01', offtakeKwh: 20, injectionKwh: 1 }],
    );
    expect(monthToDate(gridOnly, '2026-12-02', (d) => d.productionKwh)).toBeUndefined();
  });
});
