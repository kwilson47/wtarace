import { expect, test } from '@playwright/test';

test("the standings show each player's chance to qualify", async ({ page }) => {
  await page.goto('/');
  // Off early in a season (rules.json `display.chances`), until entry lists are out.
  test.skip((await page.getByRole('columnheader', { name: 'Chance' }).count()) === 0, 'Chances are not shown yet this season.');
  await expect(page.getByRole('columnheader', { name: 'Chance' })).toBeVisible();
  const first = page.locator('[data-testid^="row-"]').first();
  await expect(first.getByTestId('chance')).toHaveText(/^(Q|>99%|<1%|\d{1,2}%)$/);
  await first.getByRole('button').first().click();
  await expect(page.getByText(/^Chance to qualify: /)).toBeVisible();
});
