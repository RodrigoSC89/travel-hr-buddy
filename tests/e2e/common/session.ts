/**
 * Specs start with the session saved by tests/e2e/global-setup.ts when test credentials
 * are configured. Flows that must begin signed out (login page, redirects of anonymous
 * visitors, specs that sign in by themselves) declare it with:
 *   test.use({ storageState: NO_SESSION });
 */
export const NO_SESSION = { cookies: [], origins: [] };
