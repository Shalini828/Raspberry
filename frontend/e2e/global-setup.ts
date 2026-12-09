/**
 * Fails fast, with a useful message, when the backend the suite needs is not running.
 * The backend is NOT started by Playwright: see e2e/README.md.
 */
export default async function globalSetup(): Promise<void> {
  const apiPort = Number(process.env.E2E_API_PORT ?? 8003);
  const apiBase = process.env.E2E_API_BASE_URL ?? `http://127.0.0.1:${apiPort}/api/v1`;
  const healthUrl = new URL('/health', apiBase).toString();
  try {
    const res = await fetch(healthUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (error) {
    throw new Error(
      `The Campus Pantry API is not reachable at ${healthUrl} (${String(error)}).\n` +
        'Start it first with frontend/e2e/setup-backend.sh (see frontend/e2e/README.md).'
    );
  }
}
