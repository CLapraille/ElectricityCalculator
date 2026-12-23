import { htvaFromTvac, type TariffCard } from '../tariff.ts';

const VAT = 0.06;
const CARD =
  'Carte TotalEnergies myComfort Fixe Wallonie, décembre 2026 (montants TVAC 6 %, arrondis à 0,01)';

/**
 * TotalEnergies myComfort Fixe, Wallonie, ORES Luxembourg, carte de décembre 2026.
 * Prix de l'énergie **fixe pendant 1 an**, contribution énergie verte (3,34 c€) **comprise** dans le prix.
 * Période supposée du 01/01/2027 au 31/12/2027 : à ajuster à la date réelle du changement (D25).
 *
 * La remise de fidélité BOOSTFIDELITY65 (65 € + 2,4 c€/kWh TVAC pendant 12 mois) n'est pas modélisée ici :
 * chaque recharge est provisionnée au prix plein et la remise revient à la régularisation (comme le surplus).
 */
export const myComfortFixeDec2026OresLux: TariffCard = {
  id: 'totalenergies-mycomfort-fixe-2026-12-ores-lux',
  supplier: 'TotalEnergies',
  product: 'myComfort Fixe',
  region: 'WAL',
  dso: 'ORES (Luxembourg)',
  cardMonth: '2026-12-01',
  validFrom: '2027-01-01',
  validTo: '2027-12-31',
  // Prix fixe : coef 0, l'indice n'intervient pas.
  energy: {
    single: { coef: 0, addCt: htvaFromTvac(25.54, VAT), index: 'BELPEX_M_RLP' },
    peak: { coef: 0, addCt: htvaFromTvac(27.1, VAT), index: 'BELPEX_M_RLP' },
    offPeak: { coef: 0, addCt: htvaFromTvac(24.19, VAT), index: 'BELPEX_M_RLP' },
    exclusiveNight: { coef: 0, addCt: htvaFromTvac(24.21, VAT), index: 'BELPEX_M_RLP' },
  },
  energyVatRate: VAT,
  perKwh: [
    {
      key: 'distribution',
      label: 'Distribution ORES Luxembourg',
      category: 'network',
      ctHtva: {
        single: htvaFromTvac(11.98, VAT),
        peak: htvaFromTvac(13.27, VAT),
        offPeak: htvaFromTvac(7.39, VAT),
        exclusiveNight: htvaFromTvac(7.39, VAT),
      },
      vatRate: VAT,
      source: CARD,
    },
    {
      key: 'transport',
      label: 'Transport Elia',
      category: 'network',
      ctHtva: htvaFromTvac(2.74, VAT),
      vatRate: VAT,
      source: CARD,
    },
    {
      // La carte affiche 4,47 (TVAC) jusqu'à 50 000 kWh ; cotisation sur l'énergie : 0,00.
      key: 'excise',
      label: 'Accise fédérale',
      category: 'tax',
      ctHtva: htvaFromTvac(4.47, VAT),
      vatRate: VAT,
      source: CARD,
    },
    // Factures : 0,0750 c€/kWh, TVA 0 % (la carte affiche 0,07).
    {
      key: 'connectionFee',
      label: 'Redevance de raccordement',
      category: 'tax',
      ctHtva: 0.075,
      vatRate: 0,
      source: 'Factures de régularisation 2025 et 2026',
    },
  ],
  annual: [
    {
      key: 'supplierFee',
      label: 'Redevance fixe TotalEnergies',
      eurHtva: htvaFromTvac(90, VAT),
      vatRate: VAT,
      source: CARD,
    },
    {
      key: 'metering',
      label: 'Activité de mesure et comptage ORES',
      eurHtva: htvaFromTvac(14.1, VAT),
      vatRate: VAT,
      source: CARD,
    },
    {
      key: 'prosumer',
      label: 'Tarif prosumer ORES Luxembourg',
      eurHtva: htvaFromTvac(85.84, VAT),
      vatRate: VAT,
      perKva: true,
      onlyWith: 'compensation',
      source: CARD,
    },
  ],
};
