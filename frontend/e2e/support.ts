import { expect, request as playwrightRequest, type Page } from '@playwright/test';

/**
 * Shared helpers for the e2e specs. Everything here talks to the real local
 * backend seeded by backend/scripts/seed_demo.py + seed_verification.py.
 */

const API_PORT = Number(process.env.E2E_API_PORT ?? 8003);
export const API_BASE_URL = process.env.E2E_API_BASE_URL ?? `http://127.0.0.1:${API_PORT}/api/v1`;

// Local demo accounts created by the seed scripts (the seed scripts print this password).
export const DEMO_PASSWORD = 'password123';
export const ADMIN_EMAIL = 'kavya.ops@campuspantry.demo';
export const MANAGER_EMAIL = 'meera.manager@campuspantry.demo';
export const ATTENDANT_EMAIL = 'ramesh.pantry@campuspantry.demo';
export const SEEDED_STUDENT_EMAIL = 'arjun.sharma@gbu.ac.in';

export const GBU = 'Gautam Buddha University';
export const VIVEKANANDA_HOSTEL = 'Swami Vivekananda Hostel';
export const VIVEKANANDA_PANTRY = 'Vivekananda Hostel Pantry';

/** Unique suffix so reruns against the same database never collide. */
export function uniqueSuffix(): string {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.toUpperCase();
}

/** Sign in through the Admin tab (used by both admins and pantry managers). */
export async function loginAsStaffAdmin(page: Page, email: string): Promise<void> {
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Admin', exact: true }).click();
  await page.getByLabel('Operations Admin Email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Open Admin SaaS Dashboard' }).click();
  await expect(page).toHaveURL(/\/admin\/overview$/);
}

export async function loginAsAttendant(page: Page, email = ATTENDANT_EMAIL): Promise<void> {
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Attendant', exact: true }).click();
  await page.getByLabel('Attendant Email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Enter Attendant Console' }).click();
  await expect(page).toHaveURL(/\/attendant\/overview$/);
}

export async function loginAsStudent(page: Page, email: string, password = DEMO_PASSWORD): Promise<void> {
  await page.goto('/auth');
  await page.getByLabel('Institutional Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign In to Campus Pantry' }).click();
  await expect(page).not.toHaveURL(/\/auth$/);
}

/** Navigate inside the SPA without a full reload (keeps the in-memory session warm). */
export async function openFromNav(page: Page, linkName: string | RegExp): Promise<void> {
  await page.getByRole('link', { name: linkName }).first().click();
}

/** A tiny valid PNG. A blank card has no readable text, so the backend always sends it to manual review. */
export function blankIdCardPng(): Buffer {
  return Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAoCAIAAADBrGu+AAAAO0lEQVR42u3PAQkAAAgDMLV/59tCELYG6yT12dRzAgICAgICAgICAgICAgICAgICAgICAgICAgICArcW8XgDTdPHx9gAAAAASUVORK5CYII=',
    'base64'
  );
}

export interface TestStudent {
  email: string;
  password: string;
  name: string;
  rollNo: string;
}

/**
 * Test-data setup (not the behaviour under test): creates a GBU / Vivekananda Hostel
 * student whose ID card was approved by the admin, i.e. a student the UI lets shop.
 *
 * Done through the public API so each test has its own student and orders (the seeded
 * student is shared). student-signup.spec.ts covers this same register -> ID card ->
 * admin approval path through the browser.
 */
export async function createShoppingStudent(label = 'Shopper'): Promise<TestStudent> {
  const suffix = uniqueSuffix();
  const student: TestStudent = {
    email: `e2e.${label.toLowerCase()}.${suffix.toLowerCase()}@gbu.ac.in`,
    password: `E2e-${suffix}-pass`,
    name: `E2E ${label} ${suffix}`,
    rollNo: `E2E/${suffix}`,
  };
  const api = await playwrightRequest.newContext({ baseURL: `${API_BASE_URL}/` });
  try {
    const universities = await (await api.get('universities')).json();
    const gbu = universities.items.find((u: { name: string }) => u.name === GBU);
    const hostel = gbu.hostels.find((h: { name: string }) => h.name === VIVEKANANDA_HOSTEL);

    const registered = await api.post('auth/register', {
      data: {
        name: student.name,
        email: student.email,
        password: student.password,
        university_id: gbu.id,
        hostel_id: hostel.id,
        student_roll_no: student.rollNo,
      },
    });
    expect(registered.status(), await registered.text()).toBe(201);
    const studentToken = (await registered.json()).access_token as string;

    const upload = await api.post('students/verify/id-card', {
      headers: { Authorization: `Bearer ${studentToken}` },
      multipart: { file: { name: 'id-card.png', mimeType: 'image/png', buffer: blankIdCardPng() } },
    });
    expect(upload.ok(), await upload.text()).toBeTruthy();
    expect((await upload.json()).status).toBe('under_review');

    const adminLogin = await api.post('auth/login', { data: { email: ADMIN_EMAIL, password: DEMO_PASSWORD } });
    expect(adminLogin.ok()).toBeTruthy();
    const adminHeaders = { Authorization: `Bearer ${(await adminLogin.json()).access_token}` };
    const pending = await (await api.get('admin/verifications/pending', { headers: adminHeaders })).json();
    const attempt = pending.find((p: { student_email: string }) => p.student_email === student.email);
    expect(attempt, 'ID-card attempt should be waiting for review').toBeTruthy();
    const approved = await api.post(`admin/verifications/${attempt.attempt_id}/approve`, { headers: adminHeaders });
    expect(approved.ok(), await approved.text()).toBeTruthy();
  } finally {
    await api.dispose();
  }
  return student;
}
