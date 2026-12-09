import { expect, test, type Page } from '@playwright/test';
import { ADMIN_EMAIL, VIVEKANANDA_PANTRY, loginAsStaffAdmin, openFromNav, uniqueSuffix } from './support';

/** The live inventory table row for one product (desktop layout). */
function inventoryRow(page: Page, productName: string) {
  return page.getByRole('row').filter({ has: page.getByText(productName, { exact: true }) });
}

async function availableQty(page: Page, productName: string): Promise<number> {
  const value = await page.getByRole('spinbutton', { name: `Available quantity for ${productName}` }).inputValue();
  return Number(value);
}

test.describe('Admin catalogue management', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsStaffAdmin(page, ADMIN_EMAIL);
  });

  test('pantries page lists the seeded pantries and saves an edit', async ({ page }) => {
    await openFromNav(page, 'Pantries');
    await expect(page.getByRole('heading', { name: 'Campus Pantries & QR Posters' })).toBeVisible();
    await expect(page.getByRole('heading', { name: VIVEKANANDA_PANTRY, level: 3 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Aryabhatta Night Pantry', level: 3 })).toBeVisible();

    // Edit the Bodhisattva Library pantry's location (no other spec depends on it).
    const newLocation = `Reading Hall Annex, Central Library (desk ${uniqueSuffix()})`;
    const card = page.locator('div').filter({ has: page.getByRole('heading', { name: 'Bodhisattva Library Express', level: 3 }) })
      .filter({ has: page.getByRole('button', { name: 'Edit' }) }).last();
    await card.getByRole('button', { name: 'Edit' }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit Campus Pantry' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Location').fill(newLocation);
    await dialog.getByRole('button', { name: 'Update Pantry' }).click();

    await expect(page.getByRole('status').filter({ hasText: 'Bodhisattva Library Express updated.' })).toBeVisible();
    await expect(page.getByText(newLocation)).toBeVisible();
    // Survives a reload, so it was saved on the server.
    await page.reload();
    await expect(page.getByText(newLocation)).toBeVisible();
  });

  test('pantries page creates a new pantry', async ({ page }) => {
    const suffix = uniqueSuffix();
    const name = `E2E Pantry ${suffix}`;
    const code = `E2E-${suffix}`;

    await openFromNav(page, 'Pantries');
    await page.getByRole('button', { name: 'Add Campus Pantry' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add New Campus Pantry' });
    await dialog.getByLabel('Pantry Name').fill(name);
    await dialog.getByLabel('Pantry QR Code ID').fill(code);
    await dialog.getByLabel('University').selectOption({ label: 'Gautam Buddha University' });
    await dialog.getByLabel('Location').fill('E2E Block, Ground Floor');
    await dialog.getByRole('button', { name: 'Create Pantry' }).click();

    await expect(page.getByRole('status').filter({ hasText: `${name} created.` }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name, level: 3 })).toBeVisible();
    await page.reload();
    const heading = page.getByRole('heading', { name, level: 3 });
    await expect(heading).toBeVisible();
    await expect(page.getByText(code, { exact: true })).toBeVisible();
  });

  test('products page creates a product and lists it', async ({ page }) => {
    const suffix = uniqueSuffix();
    const name = `E2E Masala Peanuts ${suffix}`;
    const sku = `E2E-${suffix}`;

    await openFromNav(page, 'Products');
    await expect(page.getByRole('heading', { name: 'Product Catalogue' })).toBeVisible();
    await page.getByRole('button', { name: 'Add Product' }).click();

    const dialog = page.getByRole('dialog', { name: 'Add New Pantry Product' });
    await dialog.getByLabel('Product Name').fill(name);
    await dialog.getByLabel('SKU Code').fill(sku);
    await dialog.getByLabel('Category').selectOption('Snacks and biscuits');
    await dialog.getByLabel('Brand').fill('E2E Foods');
    await dialog.getByLabel('MRP (₹)').fill('40');
    await dialog.getByLabel('Selling Price (₹)').fill('35');
    await dialog.getByLabel('GST (%)').fill('5');
    await dialog.getByLabel('Initial Stock / Pantry').fill('0');
    await dialog.getByRole('button', { name: 'Create Product' }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole('textbox', { name: 'Search products by name, category, or SKU' }).fill(suffix);
    const row = page.getByRole('row').filter({ hasText: name });
    await expect(row).toBeVisible();
    await expect(row).toContainText('Snacks and biscuits');
    await expect(row).toContainText('₹35');
    // Note: the SKU typed in the form is not shown: the backend has no SKU field and the
    // UI displays "P-<product id>" instead (reported as a known issue in e2e/README.md).

    await page.reload();
    await page.getByRole('textbox', { name: 'Search products by name, category, or SKU' }).fill(suffix);
    await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible();
  });

  test('inventory page filters by pantry, adjusts stock and restocks', async ({ page }) => {
    const product = 'Haldiram’s Aloo Bhujia';

    await openFromNav(page, 'Inventory');
    await expect(page.getByRole('heading', { name: 'Pantry Inventory & Expiry Control' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Filter by pantry' }).selectOption({ label: VIVEKANANDA_PANTRY });

    // Every remaining row belongs to the chosen pantry.
    const bodyRows = page.locator('table tbody tr');
    await expect(bodyRows.first()).toBeVisible();
    const pantryCells = await bodyRows.locator('td:nth-child(2)').allInnerTexts();
    expect(pantryCells.length).toBeGreaterThan(5);
    expect(new Set(pantryCells.map((text) => text.trim()))).toEqual(new Set([VIVEKANANDA_PANTRY]));

    const row = inventoryRow(page, product);
    await expect(row).toHaveCount(1);
    const before = await availableQty(page, product);
    expect(before).toBeGreaterThan(0);

    // Adjust stock: damaged, remove 1, with a note.
    await row.getByRole('button', { name: `Adjust stock for ${product}` }).click();
    const dialog = page.getByRole('dialog', { name: `Adjust stock — ${product}` });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Reason').selectOption('damage');
    await dialog.getByLabel('Quantity to remove').fill('1');
    await dialog.getByLabel('Note (required)').fill(`E2E torn packet ${uniqueSuffix()}`);
    await dialog.getByRole('button', { name: 'Record -1' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: `${product}: -1 (damaged) recorded.` })).toBeVisible();
    await expect.poll(() => availableQty(page, product)).toBe(before - 1);

    // Restock +20 receives a new batch.
    await row.getByRole('button', { name: 'Restock +20' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Received 20 units/ })).toBeVisible();
    await expect.poll(() => availableQty(page, product)).toBe(before - 1 + 20);

    // Both changes were stored on the server.
    await page.reload();
    await page.getByRole('combobox', { name: 'Filter by pantry' }).selectOption({ label: VIVEKANANDA_PANTRY });
    await expect.poll(() => availableQty(page, product)).toBe(before + 19);
  });

  test('suppliers page creates a supplier and lists it', async ({ page }) => {
    const name = `E2E Wholesale Traders ${uniqueSuffix()}`;
    await openFromNav(page, 'Suppliers');
    await expect(page.getByRole('heading', { name: 'Suppliers & Restocking' })).toBeVisible();
    await page.getByRole('button', { name: 'Add supplier' }).first().click();

    const dialog = page.getByRole('dialog', { name: 'Add supplier' });
    await dialog.getByLabel('Supplier name').fill(name);
    await dialog.getByLabel('Contact person (optional)').fill('Ravi Gupta');
    await dialog.getByLabel('Phone (optional)').fill('+91 98100 00000');
    await dialog.getByRole('button', { name: 'Add supplier' }).click();
    await expect(dialog).toBeHidden();

    const panel = page.getByRole('tabpanel', { name: 'Suppliers' });
    await expect(panel.getByRole('cell', { name, exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('tabpanel', { name: 'Suppliers' }).getByRole('cell', { name, exact: true })).toBeVisible();
  });

  test('offers page publishes a promo code and lists it', async ({ page }) => {
    const code = `E2E${uniqueSuffix()}`.slice(0, 16);
    const headline = `E2E flat ₹10 off ${code}`;
    const validUntil = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);

    await openFromNav(page, 'Offers');
    await expect(page.getByRole('heading', { name: 'Student Offers & Promo Codes' })).toBeVisible();
    await page.getByRole('button', { name: 'Create Promo Offer' }).click();

    const dialog = page.getByRole('dialog', { name: 'Create Student Promotional Offer' });
    await dialog.getByLabel('Promo Code').fill(code);
    await dialog.getByLabel('Discount Type').selectOption('flat');
    await dialog.getByLabel('Offer Headline').fill(headline);
    await dialog.getByLabel('Description').fill('Created by the Playwright suite.');
    await dialog.getByLabel('Discount (₹)').fill('10');
    await dialog.getByLabel('Min Order (₹)').fill('50');
    await dialog.getByLabel('Valid Until').fill(validUntil);
    await dialog.getByRole('button', { name: 'Publish Offer' }).click();
    await expect(dialog).toBeHidden();

    await expect(page.getByRole('heading', { name: headline })).toBeVisible();
    await expect(page.getByText(code.toUpperCase(), { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: headline })).toBeVisible();
  });
});
