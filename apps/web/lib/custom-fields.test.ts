import { describe, expect, it } from 'vitest';
import { detectDelimiter, lostKeys, splitCsvLine } from './custom-fields';

describe('detectDelimiter', () => {
  it('prefers the most frequent separator', () => {
    expect(detectDelimiter('Nom;Référence;Prix')).toBe(';');
    expect(detectDelimiter('Nom,Référence,Prix')).toBe(',');
  });

  it('ignores separators inside quoted cells', () => {
    expect(detectDelimiter('Nom;"Prix, remise"')).toBe(';');
    expect(detectDelimiter('Nom,"Prix; remise"')).toBe(',');
    expect(detectDelimiter('Nom;"Désignation, complète";Prix,"Autre, cellule"')).toBe(';');
  });

  it('defaults to comma', () => {
    expect(detectDelimiter('Nom')).toBe(',');
  });
});

describe('splitCsvLine', () => {
  it('splits on the detected delimiter', () => {
    expect(splitCsvLine('Nom;N° de série;Prix', ';')).toEqual(['Nom', 'N° de série', 'Prix']);
  });

  it('keeps commas inside quoted cells', () => {
    expect(splitCsvLine('"Nom, complet",Prix', ',')).toEqual(['Nom, complet', 'Prix']);
    expect(splitCsvLine('Nom;"Prix; remise"', ';')).toEqual(['Nom', 'Prix; remise']);
  });

  it('trims cells and strips a trailing carriage return', () => {
    expect(splitCsvLine('Nom , Prix\r', ',')).toEqual(['Nom', 'Prix']);
  });
});

describe('lostKeys', () => {
  it('reports previous keys absent from the next set', () => {
    expect(lostKeys(['nom', 'licence'], ['nom', 'licence_key'])).toEqual(['licence']);
  });

  it('returns nothing when keys are unchanged', () => {
    expect(lostKeys(['a', 'b'], ['b', 'a'])).toEqual([]);
    expect(lostKeys([], ['a'])).toEqual([]);
  });
});
