import { test, expect } from '@playwright/test';
import { waitForEmail, extractVerifyUrl } from './helpers/mailpit';
import { seedOwner, cleanupRun, type SeededOwner } from './helpers/seed';

const RUN = `${Date.now()}`;
let owner: SeededOwner;

test.describe('magic link journey', () => {
  test.setTimeout(90000);

  test.beforeAll(async () => {
    owner = await seedOwner(RUN);
  });

  test.afterAll(async () => {
    await cleanupRun(RUN);
  });

  test('login, invitation, second member, replay protection', async ({ page, browser }) => {
    await test.step('request a magic link from the login page', async () => {
      await page.goto('/login');
      await page.getByPlaceholder('email@entreprise.fr').fill(owner.email);
      await page.getByRole('button', { name: 'Recevoir mon lien de connexion' }).click();
      await expect(page.getByText('Vérifie ta boîte mail')).toBeVisible();
    });

    await test.step('open the emailed link, confirm, and land on members', async () => {
      const { text } = await waitForEmail(owner.email);
      const url = extractVerifyUrl(text);
      await page.goto(url);
      await expect(page).toHaveURL(/\/auth\/confirm/);
      await page.getByRole('button', { name: 'Se connecter' }).click();
      await expect(page).toHaveURL(/\/members/);
      await expect(page.getByText(owner.email).first()).toBeVisible();
    });

    let firstLink = '';
    await test.step('invite a colleague', async () => {
      const { text } = await waitForEmail(owner.email);
      firstLink = extractVerifyUrl(text);
      await page.getByPlaceholder('email@entreprise.fr').fill(`collegue-${RUN}@e2e.test`);
      await page.getByRole('button', { name: 'Inviter' }).click();
      await expect(page.getByText('Invitation envoyée')).toBeVisible();
    });

    await test.step('colleague accepts in a fresh browser context', async () => {
      const { text } = await waitForEmail(`collegue-${RUN}@e2e.test`);
      const url = extractVerifyUrl(text);
      const context = await browser.newContext();
      const page2 = await context.newPage();
      await page2.goto(url);
      await page2.getByRole('button', { name: 'Se connecter' }).click();
      await expect(page2).toHaveURL(/\/members/);
      await expect(page2.getByText(`collegue-${RUN}@e2e.test`).first()).toBeVisible();
      await expect(page2.getByText(owner.email).first()).toBeVisible();
      await context.close();
    });

    await test.step('replaying the first link is rejected', async () => {
      await page.goto(firstLink);
      await page.getByRole('button', { name: 'Se connecter' }).click();
      await expect(page.getByText('invalide ou a expiré')).toBeVisible();
    });
  });
});
