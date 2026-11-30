import { expect, type Page } from '@playwright/test';
import { waitForEmail, extractVerifyUrl } from './mailpit';

export async function loginAsOwner(page: Page, email: string): Promise<void> {
  await page.goto('/login');
  await page.getByPlaceholder('email@entreprise.fr').fill(email);
  await page.getByRole('button', { name: 'Recevoir mon lien de connexion' }).click();
  await expect(page.getByText('Vérifie ta boîte mail')).toBeVisible();
  const { text } = await waitForEmail(email);
  const url = extractVerifyUrl(text);
  await page.goto(url);
  await expect(page).toHaveURL(/\/auth\/confirm/);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL(/\/members/);
}
