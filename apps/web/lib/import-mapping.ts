const HEADER_ALIASES: Record<string, string> = {
  nom: 'name',
  name: 'name',
  designation: 'name',
  referenceinterne: 'internalRef',
  refinterne: 'internalRef',
  reference: 'internalRef',
  internalref: 'internalRef',
  nserie: 'serialNumber',
  ndeserie: 'serialNumber',
  numeroserie: 'serialNumber',
  numerodeserie: 'serialNumber',
  serialnumber: 'serialNumber',
  serial: 'serialNumber',
  sn: 'serialNumber',
  description: 'description',
  marque: 'brand',
  brand: 'brand',
  modele: 'model',
  model: 'model',
  fabricant: 'manufacturer',
  manufacturer: 'manufacturer',
  categorie: 'category',
  category: 'category',
  etablissement: 'establishment',
  establishment: 'establishment',
  emplacement: 'location',
  location: 'location',
  datedachat: 'purchaseDate',
  dateachat: 'purchaseDate',
  purchasedate: 'purchaseDate',
  prix: 'purchasePrice',
  prixdachat: 'purchasePrice',
  purchaseprice: 'purchasePrice',
  montant: 'purchasePrice',
  fournisseur: 'supplierName',
  supplier: 'supplierName',
  suppliername: 'supplierName',
  garantie: 'warrantyEndDate',
  findegarantie: 'warrantyEndDate',
  warranty: 'warrantyEndDate',
  warrantyend: 'warrantyEndDate',
};

export const IMPORTABLE_FIELDS = [
  'name',
  'internalRef',
  'serialNumber',
  'description',
  'brand',
  'model',
  'manufacturer',
  'category',
  'establishment',
  'location',
  'purchaseDate',
  'purchasePrice',
  'supplierName',
  'warrantyEndDate',
] as const;

export type ImportableField = (typeof IMPORTABLE_FIELDS)[number];

export const IMPORTABLE_FIELD_LABELS: Record<ImportableField, string> = {
  name: 'Nom',
  internalRef: 'Référence interne',
  serialNumber: 'N° de série',
  description: 'Description',
  brand: 'Marque',
  model: 'Modèle',
  manufacturer: 'Fabricant',
  category: 'Catégorie (par nom)',
  establishment: 'Établissement (par nom)',
  location: 'Emplacement (par nom)',
  purchaseDate: "Date d'achat",
  purchasePrice: "Prix d'achat",
  supplierName: 'Fournisseur',
  warrantyEndDate: 'Fin de garantie',
};

export function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '');
}

/** Devine le mapping en-têtes CSV → champs importables, par nom normalisé. */
export function guessMapping(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const used = new Set<string>();
  for (const header of headers) {
    const target = HEADER_ALIASES[normalizeHeader(header)];
    if (target && !used.has(target)) {
      used.add(target);
      mapping[header] = target;
    }
  }
  return mapping;
}
