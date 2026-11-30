import { test, expect } from '@playwright/test';
import { seedOwner, cleanupRun, type SeededOwner } from './helpers/seed';
import { loginAsOwner } from './helpers/login';

const RUN = `${Date.now()}`;
let owner: SeededOwner;

test.describe('asset registry journey', () => {
  test.setTimeout(120000);

  test.beforeAll(async () => {
    owner = await seedOwner(RUN);
  });

  test.afterAll(async () => {
    await cleanupRun(RUN);
  });

  test('create category, locations, asset, search, status change, csv import', async ({
    page,
  }) => {
    await loginAsOwner(page, owner.email);

    await test.step('create the Ordinateurs category with a tracked DATE field', async () => {
      await page.goto('/settings/categories');
      await page.getByLabel('Nom *').fill('Ordinateurs');
      await page.getByRole('button', { name: 'Ajouter un champ' }).click();
      await page.getByLabel('Clé (a-z, 0-9, _)').fill('date_suivi');
      await page.getByLabel('Libellé', { exact: true }).fill('Date de suivi');
      const fieldEditor = page.locator('fieldset', { hasText: 'Champs personnalisés' });
      await fieldEditor.getByRole('combobox').selectOption({ label: 'Date' });
      await page.getByText('Suivi pour alertes').click();
      await page.getByRole('button', { name: 'Créer la catégorie' }).click();
      await expect(
        page.getByRole('heading', { name: 'Ordinateurs', exact: true }),
      ).toBeVisible();
    });

    await test.step('create an establishment and a location', async () => {
      await page.goto('/settings/locations');
      await page.getByLabel('Nom *').fill('Siège E2E');
      await page.getByRole('button', { name: 'Créer l’établissement' }).click();
      await expect(page.getByRole('heading', { name: 'Siège E2E' })).toBeVisible();
      await page.getByLabel("Nom de l'emplacement *").fill('Salle serveur');
      await page.getByRole('button', { name: 'Créer', exact: true }).click();
      await expect(page.getByText('Salle serveur', { exact: true })).toBeVisible();
    });

    let assetUrl = '';
    await test.step('create an asset through the quick form', async () => {
      await page.goto('/assets/new');
      await page.getByLabel('Nom *').fill('MacBook E2E');
      await page.getByLabel('Catégorie').selectOption({ label: 'Ordinateurs' });
      await page.getByLabel('Référence interne').fill('IT-E2E-001');
      await page.getByRole('button', { name: 'Créer l’actif' }).click();
      await expect(page).toHaveURL(/\/assets\/[a-z0-9]+$/);
      await expect(page.getByRole('heading', { name: 'MacBook E2E' })).toBeVisible();
      assetUrl = page.url();
    });

    await test.step('complete the sheet: serial number and custom field', async () => {
      await page.getByLabel('N° de série').fill('SN-DUP-001');
      await page.getByLabel('Date de suivi').fill('2026-06-30');
      await page.getByLabel('Notes').fill('Premier parc');
      await page.getByRole('button', { name: 'Enregistrer' }).click();
      await expect(page.getByText('SN-DUP-001').first()).toBeVisible();
    });

    await test.step('find it by partial serial search', async () => {
      await page.goto('/assets');
      await page.getByPlaceholder(/Rechercher/).fill('DUP-00');
      await page.getByRole('button', { name: 'Filtrer' }).click();
      await expect(page.getByRole('link', { name: 'MacBook E2E' })).toBeVisible();
    });

    await test.step('change the status twice and check the history', async () => {
      await page.goto(assetUrl);
      const statusForm = page.locator('form', {
        has: page.getByRole('button', { name: 'Changer le statut' }),
      });
      await statusForm.getByRole('combobox').selectOption({ label: 'Disponible' });
      await statusForm.getByRole('button', { name: 'Changer le statut' }).click();
      await expect(statusForm.getByRole('combobox')).toBeVisible();
      await statusForm.getByRole('combobox').selectOption({ label: 'En maintenance' });
      await statusForm.getByPlaceholder('Motif (optionnel)').fill('Écran cassé');
      await statusForm.getByRole('button', { name: 'Changer le statut' }).click();
      await expect(
        page.getByText('En réception → Disponible', { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText('Disponible → En maintenance', { exact: true }),
      ).toBeVisible();
      await expect(page.getByText('Motif : Écran cassé')).toBeVisible();
    });

    await test.step('clearing a field persists after save', async () => {
      await page.getByLabel('Notes').fill('');
      await page.getByRole('button', { name: 'Enregistrer' }).click();
      await expect(
        page.getByRole('paragraph').filter({ hasText: 'Premier parc' }),
      ).toBeHidden();
    });

    await test.step('import a csv with 3 new rows and 1 duplicate', async () => {
      await page.goto('/assets/import');
      await page.setInputFiles('input[type="file"]', 'fixtures/import.csv');
      await expect(page.getByText('Correspondance des colonnes')).toBeVisible();
      await page.getByRole('button', { name: 'Analyser le fichier' }).click();
      await expect(page.getByText('Aperçu')).toBeVisible();
      await expect(page.getByText('3 nouveau')).toBeVisible();
      await expect(page.getByText('1 doublon')).toBeVisible();
      await page.getByRole('button', { name: 'Importer 3 actifs' }).click();
      await expect(page.getByText('Import terminé')).toBeVisible();
      await expect(page.getByText('3 actifs créés')).toBeVisible();
      await expect(page.getByText('1 doublon ignoré')).toBeVisible();
    });

    await test.step('the list shows the 4 assets', async () => {
      await page.goto('/assets');
      await expect(page.getByRole('link', { name: 'MacBook E2E' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Imprimante E2E' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Écran E2E' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Vidéoprojecteur E2E' })).toBeVisible();
      await expect(page.getByText('4 actifs')).toBeVisible();
    });
  });
});
