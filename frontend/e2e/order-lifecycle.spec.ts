import { expect, test, type Page } from '@playwright/test';
import {
  VIVEKANANDA_PANTRY,
  createShoppingStudent,
  loginAsAttendant,
  SEEDED_STUDENT_EMAIL,
  loginAsStudent,
  openFromNav,
  type TestStudent,
} from './support';

/**
 * Each test creates a fresh student whose ID card the admin approved (so tests don't share
 * one student's orders), then drives the whole purchase through the browser.
 */
const PRODUCT = 'Kurkure Masala Munch';

interface PlacedOrder {
  orderId: string;
  receiptCode: string;
  /** The text encoded in the receipt QR; the attendant's scanner reads exactly this. */
  qrPayload: string;
}

async function placeAndPayOrder(page: Page, student: TestStudent): Promise<PlacedOrder> {
  await loginAsStudent(page, student.email, student.password);
  await expect(page).toHaveURL(/\/student\/home$/);

  // Open Vivekananda Hostel Pantry from the pantry picker.
  const pantryCard = page.locator('div')
    .filter({ has: page.getByRole('heading', { name: VIVEKANANDA_PANTRY, level: 3 }) })
    .filter({ has: page.getByRole('button', { name: 'Browse Pantry' }) })
    .last();
  await pantryCard.getByRole('button', { name: 'Browse Pantry' }).click();
  await expect(page).toHaveURL(/\/student\/pantry$/);
  await expect(page.getByRole('heading', { name: VIVEKANANDA_PANTRY, level: 1 })).toBeVisible();

  // Add one in-stock item to the cart.
  await page.getByRole('textbox', { name: 'Search pantry products' }).fill('Kurkure');
  await expect(page.getByRole('status').filter({ hasText: /^1 product$/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: PRODUCT })).toBeVisible();
  await expect(page.getByText(/^\d+ in stock$/)).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('button', { name: `Increase ${PRODUCT}` })).toBeVisible();

  await page.getByRole('button', { name: 'View Cart' }).click();
  await expect(page).toHaveURL(/\/student\/cart$/);
  await expect(page.getByRole('button', { name: `Remove ${PRODUCT}` })).toBeVisible();
  await page.getByRole('button', { name: 'Proceed to Checkout' }).click();
  await expect(page).toHaveURL(/\/student\/checkout$/);

  // Demo payment (DEMO_PAYMENTS_ENABLED): no real gateway is involved.
  const receiptResponse = page.waitForResponse(
    (res) => /\/orders\/\d+\/receipt$/.test(new URL(res.url()).pathname) && res.request().method() === 'GET'
  );
  await page.getByRole('button', { name: /^Confirm & Pay ₹/ }).click();
  await expect(page).toHaveURL(/\/student\/orders\/\d+$/);
  const receipt = await (await receiptResponse).json();
  const orderId = new URL(page.url()).pathname.split('/').pop() as string;

  expect(receipt.qr_payload, 'paid order should carry a pickup QR').toBeTruthy();
  expect(receipt.receipt_number).toBeTruthy();
  return { orderId, receiptCode: receipt.receipt_number, qrPayload: receipt.qr_payload };
}

test.describe('Order lifecycle', () => {
  test('student pays, attendant hands over, student sees it collected', async ({ page, browser }) => {
    const student = await createShoppingStudent('Buyer');
    const order = await placeAndPayOrder(page, student);

    // Receipt with the pickup QR and receipt code.
    await expect(page.getByText(`Show this digital QR receipt at ${VIVEKANANDA_PANTRY} to collect your items.`)).toBeVisible();
    await expect(page.getByRole('heading', { name: order.orderId, level: 1 })).toBeVisible();
    await expect(page.getByRole('img', { name: `QR code for receipt ${order.receiptCode}` })).toBeVisible();
    await expect(page.getByText('Payment: Paid')).toBeVisible();
    await expect(page.getByText('Being packed', { exact: true })).toBeVisible();
    await expect(page.getByText(PRODUCT).first()).toBeVisible();

    // The attendant, in their own session, enters the scanned QR text manually.
    const attendantContext = await browser.newContext();
    const counter = await attendantContext.newPage();
    await loginAsAttendant(counter);
    await openFromNav(counter, 'Scan Receipt');
    await expect(counter.getByRole('heading', { name: 'Verify Customer Receipt QR' })).toBeVisible();
    await counter.getByLabel('Manual Receipt / Order Code').fill(order.qrPayload);
    await counter.getByRole('button', { name: 'Verify Receipt Code' }).click();
    await expect(counter.getByText(order.receiptCode).first()).toBeVisible();
    await expect(counter.getByText(student.name).first()).toBeVisible();

    // A paid order is "being packed" until the counter marks it ready.
    await expect(counter.getByText('Not marked ready yet')).toBeVisible();
    await counter.getByRole('button', { name: 'Mark Ready for Pickup' }).click();
    await expect(counter.getByRole('status').filter({ hasText: `Order ${order.orderId} is ready.` })).toBeVisible();

    // The student's receipt now says it is ready.
    await page.getByRole('button', { name: 'Refresh status' }).click();
    await expect(page.getByText('Ready for collection', { exact: true })).toBeVisible();

    await counter.getByRole('button', { name: 'Review & Confirm Collection' }).click();
    await counter.getByRole('button', { name: 'Confirm Collection' }).click();
    await expect(
      counter.getByRole('status').filter({
        hasText: `Order ${order.orderId} (${order.receiptCode}) handed over to ${student.name}.`,
      })
    ).toBeVisible();

    // Scanning the same QR again is refused.
    await counter.getByLabel('Manual Receipt / Order Code').fill(order.qrPayload);
    await counter.getByRole('button', { name: 'Verify Receipt Code' }).click();
    await expect(counter.getByRole('alert').filter({ hasText: 'was already collected' })).toBeVisible();
    await attendantContext.close();

    // The student sees the order as collected.
    await page.getByRole('button', { name: 'Refresh status' }).click();
    await expect(page.getByRole('heading', { name: 'Items Handed Over' })).toBeVisible();
    await expect(page.getByText('Collected', { exact: true }).first()).toBeVisible();

    await openFromNav(page, 'Orders');
    await expect(page).toHaveURL(/\/student\/orders$/);
    await expect(page.getByText(order.receiptCode).first()).toBeVisible();
  });

  test('student pays and cancels: order refunded and QR withdrawn', async ({ page }) => {
    const student = await createShoppingStudent('Canceller');
    const order = await placeAndPayOrder(page, student);
    await expect(page.getByRole('img', { name: `QR code for receipt ${order.receiptCode}` })).toBeVisible();

    await page.getByRole('button', { name: 'Cancel order' }).click();
    const dialog = page.getByRole('dialog', { name: 'Cancel this order?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Confirm cancellation' }).click();
    await expect(dialog).toBeHidden();

    await expect(page.getByRole('status').filter({ hasText: /^Order cancelled\./ })).toBeVisible();
    await expect(page.getByText('This order was cancelled and its QR receipt is no longer valid.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Order Cancelled' })).toBeVisible();
    await expect(page.getByText('Cancelled', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Payment: Refunded')).toBeVisible();
    await expect(page.getByRole('img', { name: /^QR code for receipt/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Cancel order' })).toHaveCount(0);

    // Still cancelled after reloading from the server.
    await page.reload();
    await expect(page.getByText('This order was cancelled and its QR receipt is no longer valid.')).toBeVisible();
    await expect(page.getByRole('img', { name: /^QR code for receipt/ })).toHaveCount(0);
  });

  test('the seeded verified demo student can open the shop', async ({ page }) => {
    // Seeded demo students count as ID-card verified (seed_demo.py + migration a7c3e91d2b40).
    await loginAsStudent(page, SEEDED_STUDENT_EMAIL);
    await expect(page).toHaveURL(/\/student\/home$/, { timeout: 5_000 });
  });
});
