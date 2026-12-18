import { test, expect, settle } from './fixtures';

// Route changes and in-page jumps (WCAG 2.4.3 Focus Order, 4.1.3 Status
// Messages, 2.4.1 Bypass Blocks).

const focusedInfo = (page: import('@playwright/test').Page) =>
    page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return { tag: el?.tagName.toLowerCase(), text: el?.textContent?.trim().slice(0, 80), id: el?.id };
    });

test('following a link starts the new page at the top with focus on its h1', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    // Scroll well down the page, then follow a link to another route.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
    await page.getByRole('link', { name: /View All Portfolios/i }).first().click();
    await expect(page).toHaveURL(/\/graduation$/);
    await expect.poll(() => focusedInfo(page)).toMatchObject({ tag: 'h1', text: 'Finalist Portfolios' });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('keyboard activation of a nav link moves focus to the new page heading', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await page.getByRole('link', { name: 'For Partners', exact: true }).first().focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/partners$/);
    await expect.poll(() => focusedInfo(page)).toMatchObject({ tag: 'h1' });
});

test('opening a lesson keeps its heading in view (no unrequested scroll)', async ({ page }) => {
    await page.goto('/lessons');
    await settle(page);
    await page.getByRole('link', { name: /Professional Communication: Typing & Clarity/ }).click();
    await expect(page).toHaveURL(/\/lessons\/0\.1-professional-communication-typing-clarity$/);
    const heading = page.getByRole('heading', { level: 1, name: 'Professional Communication: Typing & Clarity' });
    await expect(heading).toBeFocused();
    // The AI tutor used to scrollIntoView() on mount, dragging the window down.
    await page.waitForTimeout(1500);
    await expect(heading).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('loading a lesson directly does not scroll the window', async ({ page }) => {
    await page.goto('/lessons/1.1-fundamentals-how-ai-works');
    await settle(page);
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('the skip link moves focus to the main content', async ({ page }) => {
    await page.goto('/partners');
    await settle(page);
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main-content')).toBeFocused();
});

test('a link to another page section focuses that section', async ({ page }) => {
    await page.goto('/lessons');
    await settle(page);
    await page.goto('/partners#connect');
    await expect.poll(() => focusedInfo(page)).toMatchObject({ id: 'connect' });
});

test('hero buttons move focus to the section they scroll to', async ({ page }) => {
    await page.goto('/partners');
    await settle(page);
    await page.getByRole('button', { name: /Become a Partner/ }).click();
    await expect(page.locator('#connect')).toBeFocused();

    await page.goto('/');
    await settle(page);
    await page.getByRole('link', { name: /Get Started/ }).click();
    await expect(page.locator('#apply')).toBeFocused();
    await expect(page).toHaveURL(/#apply$/);
});

test('Escape closes the mobile menu and returns focus to its button', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('/');
    await settle(page);
    const button = page.getByRole('button', { name: 'Open menu' });
    await button.click();
    await expect(page.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#mobile-menu a').first().focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-menu')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();
});

test('an unknown address shows a "not found" page with a way back', async ({ page }) => {
    await page.goto('/no-such-page');
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Go to the home page' })).toBeVisible();
});

test('an unknown lesson shows "Lesson not found" instead of loading forever', async ({ page }) => {
    await page.goto('/lessons/not-a-real-lesson');
    await expect(page.getByRole('heading', { level: 1, name: 'Lesson not found' })).toBeVisible();
    await expect(page.getByText('Loading lesson...')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Browse all lessons' })).toHaveAttribute('href', '/lessons');
});
