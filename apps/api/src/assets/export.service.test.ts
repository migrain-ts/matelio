import { describe, expect, it } from 'vitest';
import { toCsv } from './export.service';

describe('toCsv', () => {
  it('escapes commas, quotes and newlines, keeps accents', () => {
    const csv = toCsv(
      [
        { Nom: 'Mac, "Pro"', Notes: 'ligne1\nligne2', Ville: 'Montréal' },
        { Nom: 'Simple', Notes: '', Ville: 'Lyon' },
      ],
      ['Nom', 'Notes', 'Ville'],
    );
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe('Nom;Notes;Ville');
    expect(lines[1]).toBe('"Mac, ""Pro""";"ligne1\nligne2";Montréal');
    expect(lines[2]).toBe('Simple;;Lyon');
  });

  it('starts with a UTF-8 BOM for Excel', () => {
    const csv = toCsv([{ A: '1' }], ['A']);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
  });
});
