import { expect, test } from '@playwright/test';

test('home redirects anonymous visitors to the login page', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: 'Matelio' })).toBeVisible();
  await expect(page.getByText('lien magique')).toBeVisible();
});
