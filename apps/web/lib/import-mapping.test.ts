import { describe, expect, it } from 'vitest';
import { guessMapping } from './import-mapping';

describe('guessMapping', () => {
  it('maps the planned french headers', () => {
    expect(guessMapping(['N° série', 'Prix'])).toEqual({
      'N° série': 'serialNumber',
      Prix: 'purchasePrice',
    });
    expect(guessMapping(['N° de série'])).toEqual({ 'N° de série': 'serialNumber' });
  });

  it('maps common headers ignoring case, accents and punctuation', () => {
    expect(
      guessMapping([
        'Nom',
        'Référence interne',
        'Catégorie',
        "Date d'achat",
        'Prix d’achat',
        'Fournisseur',
        'Fin de garantie',
        'Marque',
        'Modèle',
        'Fabricant',
        'Établissement',
        'Emplacement',
        'Description',
      ]),
    ).toEqual({
      Nom: 'name',
      'Référence interne': 'internalRef',
      'Catégorie': 'category',
      "Date d'achat": 'purchaseDate',
      'Prix d’achat': 'purchasePrice',
      Fournisseur: 'supplierName',
      'Fin de garantie': 'warrantyEndDate',
      Marque: 'brand',
      'Modèle': 'model',
      Fabricant: 'manufacturer',
      'Établissement': 'establishment',
      Emplacement: 'location',
      Description: 'description',
    });
  });

  it('keeps unknown headers out of the mapping', () => {
    expect(guessMapping(['Colonne inconnue', 'Nom'])).toEqual({ Nom: 'name' });
  });

  it('maps each target only once, first header wins', () => {
    expect(guessMapping(['Nom', 'Désignation'])).toEqual({ Nom: 'name' });
  });
});
