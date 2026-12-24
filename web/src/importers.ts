import { unzipSync, strFromU8 } from 'fflate';
import {
  daysFromQuarterHours,
  parseOresQuarterHours,
  parseZcsReport,
  sharedStrings,
  sheetRows,
  type DailyValue,
  type DayEnergy,
} from '@ec/domain';

/** Rapport « report-aggregate » du portail ZCS Azzurro (.xlsx). */
export async function readZcsFile(file: File): Promise<DailyValue[]> {
  const zip = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const sheetName = Object.keys(zip).find((n) => /^xl\/worksheets\/sheet\d*\.xml$/.test(n));
  if (!sheetName) throw new Error(`${file.name} : aucune feuille trouvée`);
  const sst = zip['xl/sharedStrings.xml'];
  return parseZcsReport(sheetRows(strFromU8(zip[sheetName]!), sst ? sharedStrings(strFromU8(sst)) : []));
}

/** Export des quarts d'heure du compteur communicant (CSV ORES, encodé en Windows-1252). */
export async function readOresFile(file: File): Promise<DayEnergy[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  // Un CSV ORES n'est pas en UTF-8 : s'il contient des caractères de remplacement, on le relit en Windows-1252.
  const text = utf8.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(bytes) : utf8;
  const days = daysFromQuarterHours(parseOresQuarterHours(text));
  if (days.length === 0) throw new Error(`${file.name} : aucun quart d'heure reconnu`);
  return days;
}
