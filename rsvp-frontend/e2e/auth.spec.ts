import { expect, test, type Page } from '@playwright/test';

/**
 * The E2E layer of §11. The cases here are the ones from the §11.2 mandatory
 * table that can run against the seeded demo accounts without creating data:
 * #1, #2, #3, #6, #8 and the §14 theme toggle.
 *
 * The API must be running on 127.0.0.1:8000 with DemoUsersSeeder applied.
 */

const ADMIN = { email: 'carlalcantara22sh@gmail.com', password: 'Carl@12345' };
const ORGANIZER = { email: 'banthings2@gmail.com', password: 'Ayban@12345' };

async function signIn(page: Page, credentials: { email: string; password: string }) {
  await page.goto('/login');
  await page.getByLabel(/^Email/).fill(credentials.email);
  await page.getByLabel(/^Password/).fill(credentials.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test.describe('login page markup (#6)', () => {
  test('has exactly one form and no role selector', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.locator('form')).toHaveCount(1);
    await expect(page.getByRole('radio')).toHaveCount(0);
    await expect(page.getByRole('tab')).toHaveCount(0);
    await expect(page.getByRole('combobox')).toHaveCount(0);

    // No button may offer a role to pick.
    const buttons = await page.getByRole('button').all();
    for (const button of buttons) {
      const label = `${await button.innerText()} ${(await button.getAttribute('aria-label')) ?? ''}`;
      expect(label).not.toMatch(/admin|organizer|guest/i);
    }
  });

  test('the only form fields are email, password and remember me', async ({ page }) => {
    await page.goto('/login');
    // The page is client-rendered: wait for the form before reading it.
    await expect(page.getByLabel(/^Email/)).toBeVisible();

    const names = await page.locator('form input').evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).name),
    );
    expect(names).toEqual(['email', 'password', 'remember']);
  });
});

test.describe('unauthenticated API access (#8)', () => {
  test('GET /api/user without a session is 401', async ({ request }) => {
    const response = await request.get('/api/user');
    expect(response.status()).toBe(401);
  });

  test('a protected page redirects to /login', async ({ page }) => {
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  });
});

test.describe('role resolution on sign-in (#1, #2)', () => {
  test('the seeded admin lands on the admin dashboard', async ({ page }) => {
    await signIn(page, ADMIN);

    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Admin dashboard' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Sidebar' })).toContainText('Administrator');
  });

  test('the seeded organizer lands on the organizer dashboard', async ({ page }) => {
    await signIn(page, ORGANIZER);

    await expect(page).toHaveURL(/\/organizer\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Organizer dashboard' })).toBeVisible();
  });

  test('an organizer cannot reach the admin area', async ({ page }) => {
    await signIn(page, ORGANIZER);
    await expect(page).toHaveURL(/\/organizer\/dashboard$/);

    await page.goto('/admin/users');
    await expect(page).toHaveURL(/\/organizer\/dashboard$/);
  });

  test('signing out returns the visitor to /login', async ({ page }) => {
    await signIn(page, ADMIN);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Admin dashboard' })).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).click();

    await expect(page).toHaveURL(/\/login$/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

    // The session must really be gone, not just navigated away from.
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('gmail-only rule reaches the form (#3)', () => {
  test('a non-gmail address is rejected before the request is sent', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/^Email/).fill('carl@yahoo.com');
    await page.getByLabel(/^Password/).fill('Carl@12345');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByText('Use a @gmail.com email address only.')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('theme toggle (#14)', () => {
  test('restyles the page, persists, and survives a reload', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();

    const bodyBg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    const lightBg = await bodyBg();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');

    await page.getByRole('button', { name: /switch to dark mode/i }).first().click();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('ds-theme'))).toBe('dark');

    // Both surfaces flip; the 300ms colour transition then settles.
    await expect.poll(bodyBg).not.toBe(lightBg);
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).color))
      .toBe('rgb(233, 234, 226)');
    await page.waitForTimeout(450);
    const darkBg = await bodyBg();

    // No flash of the wrong theme on reload: index.html's inline guard applies
    // the stored theme before any module script runs.
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        (window as unknown as { __themeAtDomReady: string | null }).__themeAtDomReady =
          document.documentElement.getAttribute('data-theme');
      });
    });

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect.poll(bodyBg).toBe(darkBg);

    expect(
      await page.evaluate(
        () => (window as unknown as { __themeAtDomReady: string | null }).__themeAtDomReady,
      ),
    ).toBe('dark');
  });
});


test.describe('the root URL', () => {
  test('an anonymous visitor gets the login form at the root URL', async ({ page }) => {
    await page.goto('/');

    // Typing the bare URL shows the sign-in form itself: no marketing page and
    // no redirect hop first — the URL the visitor typed is the one they stay on.
    await expect(page).toHaveURL(/localhost:5173\/$/);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.getByLabel(/^Email/)).toBeVisible();
    await expect(page.getByLabel(/^Password/)).toBeVisible();
    await expect(page.locator('form')).toHaveCount(1);
    await expect(page.getByRole('complementary', { name: 'Sidebar' })).toHaveCount(0);
  });

  test('a signed-in visitor is sent on to their own dashboard', async ({ page }) => {
    await signIn(page, ADMIN);
    await expect(page).toHaveURL(/\/admin\/dashboard$/);

    await page.goto('/');
    await expect(page).toHaveURL(/\/admin\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Admin dashboard' })).toBeVisible();

    // Leave no session behind for the other cases in this file.
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});
