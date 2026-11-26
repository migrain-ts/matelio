import { expect, test } from '@playwright/test';

test('home page shows Matelio and a reachable api', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Matelio' })).toBeVisible();
  await expect(page.getByText('API : opérationnelle')).toBeVisible();
});
