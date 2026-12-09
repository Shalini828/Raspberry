import { expect, test } from '@playwright/test';
import { MANAGER_EMAIL, VIVEKANANDA_PANTRY, loginAsStaffAdmin, openFromNav } from './support';

// Meera Iyer is a pantry manager assigned only to Vivekananda Hostel Pantry (seed_demo.py).
test.describe('Pantry manager scope', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsStaffAdmin(page, MANAGER_EMAIL);
  });

  test('inventory pantry filter offers only her pantry', async ({ page }) => {
    await openFromNav(page, 'Inventory');
    await expect(page.getByRole('heading', { name: 'Pantry Inventory & Expiry Control' })).toBeVisible();

    const filter = page.getByRole('combobox', { name: 'Filter by pantry' });
    await expect(filter.locator('option', { hasText: VIVEKANANDA_PANTRY })).toHaveCount(1);
    const pantryOptions = (await filter.locator('option').allInnerTexts())
      .map((label) => label.trim())
      .filter((label) => label !== 'All Pantries');
    expect(pantryOptions).toEqual([VIVEKANANDA_PANTRY]);

    // Every stock row shown belongs to her pantry.
    const pantryCells = await page.locator('table tbody tr td:nth-child(2)').allInnerTexts();
    expect(pantryCells.length).toBeGreaterThan(0);
    expect(new Set(pantryCells.map((text) => text.trim()))).toEqual(new Set([VIVEKANANDA_PANTRY]));
  });

  test('pantries page shows only her pantry', async ({ page }) => {
    await openFromNav(page, 'Pantries');
    await expect(page.getByRole('heading', { name: VIVEKANANDA_PANTRY, level: 3 })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3 })).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Aryabhatta Night Pantry' })).toHaveCount(0);
  });

  test('"Notify staff" for her pantry reports the result', async ({ page }) => {
    await openFromNav(page, 'Inventory');
    const notify = page.getByRole('button', { name: 'Notify staff' });
    await page.getByRole('combobox', { name: 'Filter by pantry' }).selectOption({ label: VIVEKANANDA_PANTRY });
    await expect(notify).toBeEnabled();
    await notify.click();
    // First run creates alerts; reruns on the same database report that staff already have them.
    await expect(
      page.getByRole('status').filter({
        hasText: new RegExp(
          `^(Staff notified about ${VIVEKANANDA_PANTRY}: \\d+ new alert notification\\(s\\)\\.|` +
            `Nothing new to send for ${VIVEKANANDA_PANTRY}: staff already have these alerts\\.)$`
        ),
      })
    ).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: 'Could not notify staff' })).toHaveCount(0);
  });
});
