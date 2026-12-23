import { describe, expect, it } from 'vitest';
import { chargeCost } from './charge.ts';
import {
  myComfortAug2026OresLux as variable,
  myComfortFixeDec2026OresLux as fixe,
} from './fixtures/index.ts';
import { marginalUnitPrice } from './price.ts';
import { cardFor } from './tariff.ts';

describe('myComfort Fixe (carte de décembre 2026)', () => {
  // Aucun indice n'est fourni : un prix fixe ne doit pas en avoir besoin.
  const p = marginalUnitPrice(fixe, { BELPEX_M_RLP: Number.NaN });

  it('retrouve les 25,54 c€ TVAC de la carte, sans indice', () => {
    expect(Math.round(p.lines.find((l) => l.key === 'energy')!.ctTvac * 100) / 100).toBe(25.54);
  });

  it('un kWh rechargé coûte ≈ 44,8 c€ TVAC (énergie verte comprise dans l’énergie)', () => {
    expect(p.lines.map((l) => l.key)).toEqual([
      'energy',
      'distribution',
      'transport',
      'excise',
      'connectionFee',
    ]);
    expect(p.ctTvac).toBeCloseTo(44.805, 2);
  });

  it('recharges de 20 et 60 kWh', () => {
    expect(chargeCost(20, p).tvacCents).toBe(897);
    expect(chargeCost(60, p).tvacCents).toBe(2689);
  });

  it('prend le relais du variable au 1er janvier 2027', () => {
    expect(cardFor([variable, fixe], '2026-12-31').id).toBe(variable.id);
    expect(cardFor([variable, fixe], '2027-01-01').id).toBe(fixe.id);
  });
});
