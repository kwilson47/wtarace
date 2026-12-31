import { expect, test } from '@playwright/test';

test('the site nav reaches every tournament and player from any page', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Site' });
  await expect(nav.getByRole('link', { name: 'Standings' })).toHaveAttribute('aria-current', 'page');

  await nav.getByRole('link', { name: 'Tournaments' }).click();
  await expect(page).toHaveURL(/\/tournaments\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Tournaments: \d{4} race$/);
  await page.getByRole('navigation', { name: 'Season' }).getByRole('link', { name: '2026' }).click();
  await expect(page).toHaveURL(/\/2026\/tournaments\/$/);
  await page.getByRole('region', { name: 'Completed' }).getByRole('link', { name: 'Toronto' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Toronto 2026');

  await page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Players' }).click();
  await expect(page).toHaveURL(/\/2026\/players\/$/);
  await page.getByRole('searchbox', { name: 'Find a player' }).fill('swiatek');
  await page.getByRole('link', { name: 'Iga Swiatek' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Iga Swiatek');
});

test('a finished season keeps its standings, player pages and race chart, and links back to this one', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Season' }).getByRole('link', { name: '2026' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Race to the WTA Finals 2026: final standings');
  await expect(page.getByTestId('row-elena-rybakina')).toContainText('8,099');
  await page.getByRole('button', { name: 'Elena Rybakina' }).click();
  await page.getByRole('link', { name: 'Player Profile' }).click();
  await expect(page).toHaveURL(/\/2026\/players\/elena-rybakina\/$/);
  await expect(page).toHaveTitle('Elena Rybakina: 2026 season results');
  await expect(page.locator('section.tournament').first()).toBeVisible();
  await page.getByRole('link', { name: 'Compare with others →' }).click();
  await expect(page.locator('path.series')).toHaveCount(1);
  await page.getByRole('navigation', { name: 'Season' }).getByRole('link', { name: '2027' }).click();
  await expect(page).toHaveURL(/\/race-history\/$/);
  await expect(page).not.toHaveURL(/2026/);
});
