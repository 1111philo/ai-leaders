import { test, expect, ROUTES, axeViolations, settle } from './fixtures';

// Page-level checks for every route: automated WCAG 2.1 A/AA rules (axe-core),
// page titles (2.4.2), language (3.1.1), a single h1 and no skipped heading
// levels (1.3.1), and reflow at 320 CSS px (1.4.10).
//
// Automated rules find only part of what WCAG asks; see
// docs/accessibility/README.md for the manual checks that remain.

for (const route of ROUTES) {
    test.describe(route.path, () => {
        test('has no axe-core WCAG 2.1 A/AA violations', async ({ page }) => {
            await page.goto(route.path);
            await settle(page);
            expect(await axeViolations(page)).toEqual([]);
        });

        test('has a descriptive title, a language, one h1 and an ordered outline', async ({ page }) => {
            await page.goto(route.path);
            await settle(page);
            await expect(page).toHaveTitle(route.title);
            expect(await page.locator('html').getAttribute('lang')).toBe('en');

            const levels = await page.evaluate(() =>
                Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]'))
                    .filter((h) => !h.closest('[aria-hidden="true"]'))
                    .map((h) => Number(h.getAttribute('aria-level') || h.tagName.slice(1))));
            expect(levels.filter((l) => l === 1), 'exactly one h1').toHaveLength(1);
            expect(levels[0], 'outline starts at the h1').toBe(1);
            levels.forEach((level, i) => {
                if (i > 0) expect(level - levels[i - 1], `heading ${i} (h${level}) skips a level after h${levels[i - 1]}`).toBeLessThanOrEqual(1);
            });
        });

        test('reflows at 320 CSS pixels without horizontal scrolling', async ({ page }) => {
            await page.setViewportSize({ width: 320, height: 640 });
            await page.goto(route.path);
            await settle(page);
            const overflow = await page.evaluate(() => {
                const doc = document.scrollingElement!;
                return doc.scrollWidth - doc.clientWidth;
            });
            expect(overflow).toBeLessThanOrEqual(0);
        });
    });
}

test('titles are unique across routes', async ({ page }) => {
    const titles = new Map<string, string>();
    for (const route of ROUTES) {
        await page.goto(route.path);
        await page.waitForLoadState('domcontentloaded');
        await page.waitForTimeout(100);
        const title = await page.title();
        expect(titles.get(title), `${route.path} shares its title with ${titles.get(title)}`).toBeUndefined();
        titles.set(title, route.path);
    }
});

test('legacy URLs redirect to their pages', async ({ page }) => {
    await page.goto('/employers');
    await expect(page).toHaveURL(/\/partners$/);
    await page.goto('/edu-partners');
    await expect(page).toHaveURL(/\/universities$/);
});
