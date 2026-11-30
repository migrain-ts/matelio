export function detectDelimiter(line: string): ',' | ';' {
  // Ignore les séparateurs à l'intérieur des cellules citées avant de compter.
  const outsideQuotes = line.replace(/"(?:[^"]|"")*"/g, '');
  return (outsideQuotes.match(/;/g)?.length ?? 0) > (outsideQuotes.match(/,/g)?.length ?? 0)
    ? ';'
    : ',';
}

/** Découpe une ligne CSV en respectant les guillemets (pas de dépendance externe). */
export function splitCsvLine(line: string, delimiter: ',' | ';'): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (inQuotes && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

/** Clés présentes dans les définitions précédentes mais absentes des nouvelles — leurs valeurs stockées sur les actifs seront perdues à la prochaine sauvegarde. */
export function lostKeys(
  previousKeys: string[],
  nextKeys: string[],
): string[] {
  const next = new Set(nextKeys);
  return previousKeys.filter((key) => !next.has(key));
}
