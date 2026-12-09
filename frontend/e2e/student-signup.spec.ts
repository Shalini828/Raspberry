import { expect, test, type Page } from '@playwright/test';
import {
  ADMIN_EMAIL,
  GBU,
  VIVEKANANDA_HOSTEL,
  blankIdCardPng,
  loginAsStaffAdmin,
  openFromNav,
  uniqueSuffix,
} from './support';

/**
 * Real behaviour in API mode (read from backend/app/routers/auth.py, students.py and
 * frontend/src/utils/studentVerification.ts):
 *  - registration needs no registry match; the account starts "pending" on /student/verification;
 *  - with EMAIL_DEBUG the page shows the "Development code" returned as dev_otp;
 *  - a confirmed @gbu.ac.in email marks the student "verified by email", but shopping stays
 *    locked until the ID card is verified (team rule, enforced by the server too); the student
 *    can then upload the ID card;
 *  - an unreadable ID card (no OCR text / enrollment number not in the registry) goes to the
 *    admin verification queue, and approval unlocks shopping.
 */

async function registerStudentThroughUi(page: Page, label: string) {
  const suffix = uniqueSuffix();
  const student = {
    name: `E2E ${label} ${suffix}`,
    email: `e2e.${label.toLowerCase()}.${suffix.toLowerCase()}@gbu.ac.in`,
    password: `E2e-${suffix}-pass`,
    rollNo: `E2E/${suffix}`,
  };

  await page.goto('/auth');
  await page.getByRole('button', { name: 'New student? Register' }).click();
  await expect(page.getByRole('heading', { name: 'Create Student Account' })).toBeVisible();

  await page.getByLabel('Full Name').fill(student.name);
  await page.getByLabel('Roll / Student ID').fill(student.rollNo);
  await page.getByLabel('College Email').fill(student.email);
  await page.getByLabel('Password').fill(student.password);
  const university = page.getByLabel('University');
  await expect(university).toBeEnabled(); // the list is loaded from the server
  await university.selectOption({ label: GBU });
  await page.getByLabel('Hostel').selectOption({ label: VIVEKANANDA_HOSTEL });
  await page.getByRole('button', { name: 'Register & Proceed to Verification' }).click();

  await expect(page).toHaveURL(/\/student\/verification$/);
  await expect(page.getByRole('heading', { name: 'Student Identity Verification' })).toBeVisible();
  await expect(page.getByText(`${student.name} · ${student.rollNo} · ${GBU}`)).toBeVisible();
  return student;
}

test.describe('Student sign-up and verification', () => {
  test('a new @gbu.ac.in student registers and confirms the email code', async ({ page }) => {
    const student = await registerStudentThroughUi(page, 'Signup');
    await expect(page.getByRole('heading', { name: '1. Institutional Email' })).toBeVisible();
    // Email step badge.
    await expect(page.getByText('Not confirmed', { exact: true })).toBeVisible();

    // Request the code; in development the API returns it and the page shows it.
    const otpResponse = page.waitForResponse(
      (res) => res.url().endsWith('/students/verify/email/request') && res.request().method() === 'POST'
    );
    await page.getByRole('button', { name: 'Request OTP' }).click();
    const response = await otpResponse;
    expect(response.status()).toBe(200);
    const devOtp = (await response.json()).dev_otp as string;
    expect(devOtp).toMatch(/^\d{6}$/);
    await expect(page.getByRole('status').filter({ hasText: /^Verification code sent to e\*+@gbu\.ac\.in\.$/ })).toBeVisible();
    await expect(page.getByText(`Development code: ${devOtp}`)).toBeVisible();

    await page.getByLabel('Six-digit email code').fill(devOtp);
    await page.getByRole('button', { name: 'Confirm OTP' }).click();

    await expect(
      page.getByRole('status').filter({
        hasText: 'Institutional email confirmed. ID-card verification is still required for shopping access.',
      })
    ).toBeVisible();
    await expect(page.getByText('Confirmed', { exact: true })).toBeVisible();
    await expect(page.getByText('Not confirmed', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Method: institutional email')).toBeVisible();
    await expect(
      page.getByText('Your email is verified, but ID-card verification is still required.', { exact: false })
    ).toBeVisible();

    // Shopping routes stay locked: the student is sent back to verification.
    await page.goto('/student/home');
    await expect(page).toHaveURL(/\/student\/verification$/);
    await expect(page.getByText(student.email).first()).toBeVisible();

    // ...and can now upload the ID card (the server used to refuse: "You are already verified").
    await page.getByLabel('Choose a student ID-card image').setInputFiles({
      name: 'student-id.png',
      mimeType: 'image/png',
      buffer: blankIdCardPng(),
    });
    await page.getByRole('button', { name: 'Submit ID for Verification' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Your ID card is under review. You can shop after the review result is approved.' })
    ).toBeVisible();
  });

  test('an ID card approved by the admin unlocks shopping', async ({ page, browser }) => {
    const student = await registerStudentThroughUi(page, 'IdCard');

    await page.getByLabel('Choose a student ID-card image').setInputFiles({
      name: 'student-id.png',
      mimeType: 'image/png',
      buffer: blankIdCardPng(),
    });
    await expect(page.getByRole('img', { name: 'Selected student ID card preview' })).toBeVisible();
    await page.getByRole('button', { name: 'Submit ID for Verification' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Your ID card is under review. You can shop after the review result is approved.' })
    ).toBeVisible();

    // The admin approves it from the verification queue in a separate session.
    const adminContext = await browser.newContext();
    const admin = await adminContext.newPage();
    await loginAsStaffAdmin(admin, ADMIN_EMAIL);
    await openFromNav(admin, 'Verification Queue');
    const card = admin.locator('div').filter({ has: admin.getByRole('heading', { name: student.name, level: 3 }) })
      .filter({ has: admin.getByRole('button', { name: 'Review student' }) }).last();
    await expect(card).toContainText(student.email);
    await expect(card).toContainText(student.rollNo);
    await card.getByRole('button', { name: 'Review student' }).click();
    const review = admin.getByRole('dialog', { name: 'Review student ID card' });
    await expect(review.getByRole('button', { name: 'Approve' })).toBeEnabled();
    await review.getByRole('button', { name: 'Approve' }).click();
    await expect(admin.getByRole('status').filter({ hasText: `${student.name}'s student ID card was approved.` })).toBeVisible();
    await adminContext.close();

    // Back in the student's session the result is shown and shopping opens up.
    await page.getByRole('button', { name: 'Refresh status' }).click();
    await expect(page.getByText('Method: id card')).toBeVisible();
    await expect(page.getByText('Your student ID card is verified. Shopping access is enabled.')).toBeVisible();
    await page.goto('/student/home');
    await expect(page).toHaveURL(/\/student\/home$/);
    await expect(page.getByRole('heading', { name: 'Choose Your Campus Pantry' })).toBeVisible();
  });
});
