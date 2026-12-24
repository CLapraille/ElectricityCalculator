/**
 * Lecture minimale d'une feuille Excel (.xlsx) déjà décompressée : le XML de la feuille et celui des chaînes partagées.
 * Suffit pour les rapports de l'onduleur ZCS (une feuille, cellules texte ou nombre). Pas de formules, pas de dates Excel.
 */

const decode = (s: string): string =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&');

/** Texte d'un élément <si> ou <is> : concatène tous ses <t> (texte enrichi compris). */
const textOf = (xml: string): string =>
  [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decode(m[1]!)).join('');

export function sharedStrings(xml: string): string[] {
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]!));
}

/** Index de colonne (A = 0) d'une référence de cellule comme « C12 ». */
const columnIndex = (ref: string): number => {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

/** Lignes de la feuille, chaque cellule en texte ('' si vide). */
export function sheetRows(sheetXml: string, strings: readonly string[]): string[][] {
  const rows: string[][] = [];
  for (const row of sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const c of row[1]!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1]!;
      const body = c[2] ?? '';
      const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
      const type = /\bt="(\w+)"/.exec(attrs)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let value = '';
      if (type === 's' && v !== undefined) value = strings[Number(v)] ?? '';
      else if (type === 'inlineStr') value = textOf(body);
      else if (v !== undefined) value = decode(v);
      const i = ref ? columnIndex(ref) : cells.length;
      while (cells.length < i) cells.push('');
      cells[i] = value;
    }
    rows.push(cells);
  }
  return rows;
}
