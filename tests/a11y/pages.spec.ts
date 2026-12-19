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

        test('keeps text readable with WCAG text-spacing overrides at 320 CSS pixels', async ({ page }) => {
            await page.setViewportSize({ width: 320, height: 640 });
            await page.goto(route.path);
            await settle(page);
            // WCAG 1.4.12: line height 1.5, paragraph spacing 2em, letter
            // spacing 0.12em, word spacing 0.16em.
            await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }' });
            await page.waitForTimeout(200);
            const problems = await page.evaluate(() => {
                const doc = document.scrollingElement!;
                const found: string[] = [];
                if (doc.scrollWidth > doc.clientWidth) found.push(`page scrolls sideways by ${doc.scrollWidth - doc.clientWidth}px`);
                // Visible text that ends up outside the viewport or outside an
                // ancestor that hides overflow (clipped). Measured on the text
                // itself, so decorative layers and .sr-only text don't count.
                const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
                const range = document.createRange();
                for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                    const el = node.parentElement;
                    if (!el || !node.textContent?.trim() || el.closest('[aria-hidden="true"], .sr-only, script, style')) continue;
                    range.selectNodeContents(node);
                    const r = range.getBoundingClientRect();
                    if (r.width === 0) continue;
                    let box = { left: 0, right: doc.clientWidth, top: -Infinity, bottom: Infinity };
                    let exempt = false;
                    for (let a: HTMLElement | null = el; a && a !== document.body; a = a.parentElement) {
                        const cs = getComputedStyle(a);
                        const ar = a.getBoundingClientRect();
                        // Visually hidden on purpose (clip / 1px technique).
                        if (cs.clip !== 'auto' || cs.clipPath !== 'none' || ar.width <= 1) { exempt = true; break; }
                        // Inside a scroll container (e.g. a data table): reachable by
                        // scrolling, and two-dimensional tables are exempt from 1.4.10.
                        if (cs.overflowX === 'auto' || cs.overflowX === 'scroll' || cs.overflowY === 'auto' || cs.overflowY === 'scroll') { exempt = true; break; }
                        if (cs.overflowX !== 'visible') box = { ...box, left: Math.max(box.left, ar.left), right: Math.min(box.right, ar.right) };
                        // Vertical clipping too: a fixed-height box that hides overflow
                        // cuts off the extra lines the spacing overrides create.
                        if (cs.overflowY !== 'visible') box = { ...box, top: Math.max(box.top, ar.top), bottom: Math.min(box.bottom, ar.bottom) };
                    }
                    if (!exempt && (r.right > box.right + 1 || r.left < box.left - 1 || r.bottom > box.bottom + 1 || r.top < box.top - 1)) found.push(`"${node.textContent.trim().slice(0, 40)}" (${el.tagName.toLowerCase()}) is cut off`);
                }
                return found;
            });
            expect(problems).toEqual([]);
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

// The routes above are scanned at 1280x800. Phones get a different layout
// (the mobile menu, stacked sections), so scan the main pages there too.
const MOBILE_ROUTES = ['/', '/partners', '/universities', '/lessons', '/lessons/0.1-professional-communication-typing-clarity', '/graduation', '/report', '/orientation/'];
for (const path of MOBILE_ROUTES) {
    test(`${path} has no axe-core WCAG 2.1 A/AA violations at 375x667`, async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 667 });
        await page.goto(path);
        await settle(page);
        expect(await axeViolations(page)).toEqual([]);
    });
}

for (const path of ['/', '/partners']) {
    test(`${path} has no axe-core WCAG 2.1 A/AA violations with the mobile menu open`, async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 667 });
        await page.goto(path);
        await settle(page);
        await page.getByRole('button', { name: 'Open menu' }).click();
        await expect(page.locator('#mobile-menu')).toBeVisible();
        expect(await axeViolations(page)).toEqual([]);
    });
}
