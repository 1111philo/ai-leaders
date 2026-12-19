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

test('the mobile menu scrolls when it is taller than the screen (400% zoom size)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 256 });
    await page.goto('/');
    await settle(page);
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.locator('#mobile-menu');
    await expect(menu).toBeVisible();
    // The last link (Login) must be reachable by scrolling the menu itself.
    const login = menu.getByRole('link', { name: 'Login' });
    await login.scrollIntoViewIfNeeded();
    await expect(login).toBeInViewport();
});

test('tabbing past the last mobile menu link closes the menu', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('/');
    await settle(page);
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.locator('#mobile-menu').getByRole('link', { name: 'Login' }).focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#mobile-menu')).toHaveCount(0);
    // Focus is on content that is no longer covered by the menu.
    const covered = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!hit && !!hit.closest('nav') && !el.closest('nav');
    });
    expect(covered).toBe(false);
});

test('a submenu opened by hovering closes with Escape without moving the pointer', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await page.getByRole('link', { name: 'For Partners', exact: true }).first().hover();
    const toggle = page.getByRole('button', { name: 'For Partners sections' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

const FOCUS_UNDER_NAV_CASES = [
    { name: 'at desktop size with motion', viewport: null, paths: ['/', '/partners', '/universities', '/report'] },
    // 1.4.10 sizes: a 320 x 256 viewport is a 1280 x 1024 screen at 400% zoom.
    { name: 'at 320 x 256 CSS pixels', viewport: { width: 320, height: 256 }, paths: ['/', '/partners', '/report'] },
];

for (const c of FOCUS_UNDER_NAV_CASES) test(`focused controls are not hidden behind the fixed nav ${c.name}`, async ({ page }) => {
    if (c.viewport) await page.setViewportSize(c.viewport);
    for (const path of c.paths) {
        await page.goto(path);
        await settle(page);
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        // Walk backwards through the page: reverse tabbing is where the fixed
        // nav used to cover the focused control.
        for (let i = 0; i < 40; i++) {
            await page.keyboard.press('Shift+Tab');
            // Judge the settled position: smooth scrolling is on in this pass.
            await page.evaluate(() => new Promise<void>((resolve) => {
                let last = -1, still = 0;
                const tick = () => {
                    if (window.scrollY === last && ++still >= 3) return resolve();
                    if (window.scrollY !== last) still = 0;
                    last = window.scrollY;
                    requestAnimationFrame(tick);
                };
                requestAnimationFrame(tick);
            }));
            const hidden = await page.evaluate(() => {
                const el = document.activeElement as HTMLElement | null;
                if (!el || el === document.body || el.closest('nav') || getComputedStyle(el).position === 'fixed') return null;
                const r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) return null;
                const nav = document.querySelector('nav')!.getBoundingClientRect();
                // Only judge elements that overlap the nav bar's area.
                if (r.top >= nav.bottom || r.bottom <= 0) return null;
                const shown = r.bottom - nav.bottom;
                return shown < 1 ? `${el.tagName}#${el.id} [${Math.round(r.top)},${Math.round(r.bottom)} nav ${Math.round(nav.bottom)}] "${(el.textContent || (el as HTMLInputElement).name || '').trim().slice(0, 40)}"` : null;
            });
            expect(hidden, `${path}: focused element hidden under the nav`).toBeNull();
        }
    }
});

test('in forced-colors mode focused controls still show an outline', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto('/partners');
    await settle(page);
    await page.locator('#company').focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    const style = await page.locator('#company').evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(style).not.toBe('none');
});

test('mobile menu section links sit in nested lists under their page link', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('/');
    await settle(page);
    await page.getByRole('button', { name: 'Open menu' }).click();
    const groups = page.locator('#mobile-menu > div > ul > li');
    await expect(groups).toHaveCount(3);
    for (const name of ['For Partners', 'For Universities']) {
        const group = groups.filter({ has: page.getByRole('link', { name, exact: true }) });
        await expect(group.getByRole('list').getByRole('link', { name: 'Get in Touch' })).toHaveCount(1);
    }
});

test('a same-page section link in the mobile menu scrolls to and focuses the section', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await settle(page);
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.locator('#mobile-menu').getByRole('link', { name: 'FAQ' }).click();
    await expect(page.locator('#faq')).toBeFocused();
    await expect.poll(async () => page.locator('#faq').evaluate((el) => Math.round(el.getBoundingClientRect().top)), { timeout: 4000 })
        .toBeLessThan(200);
});

test('hero call-to-action buttons show a focus indicator', async ({ page }) => {
    for (const path of ['/', '/partners', '/universities']) {
        await page.goto(path);
        await settle(page);
        const cta = page.locator('main').getByRole(path === '/' ? 'link' : 'button', { name: path === '/' ? 'Get Started' : 'Become a Partner' }).first();
        await cta.focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await expect(cta).toBeFocused();
        const outline = await cta.evaluate((el) => { const s = getComputedStyle(el); return `${s.outlineStyle} ${s.outlineWidth}`; });
        expect(outline, path).toMatch(/^solid [1-9]/);
    }
});

test('the mobile menu button only references the menu while it exists', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto('/');
    await settle(page);
    const open = page.getByRole('button', { name: 'Open menu' });
    await expect(open).not.toHaveAttribute('aria-controls', /.*/);
    await open.click();
    const close = page.getByRole('button', { name: 'Close menu' });
    await expect(close).toHaveAttribute('aria-controls', 'mobile-menu');
    await expect(page.locator('#mobile-menu')).toHaveCount(1);
});

test('the section in view is marked in the submenu by more than colour', async ({ page }) => {
    await page.goto('/partners#connect');
    await settle(page);
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: 'For Partners sections' }).click();
    const current = page.locator('nav a[aria-current="location"]');
    await expect(current).toHaveCount(1);
    await expect(current).toHaveText('Get in Touch');
    const style = await current.evaluate((el) => ({ weight: Number(getComputedStyle(el).fontWeight), shadow: getComputedStyle(el).boxShadow }));
    expect(style.weight).toBeGreaterThanOrEqual(600);
    expect(style.shadow).toContain('inset');
    // The same section id on another page is not marked as current.
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'For Universities sections' }).click();
    await expect(page.locator('nav a[aria-current="location"]')).toHaveCount(0);
});

test('after moving to another page, the submenu marks that page\'s sections, not the last page\'s', async ({ page }) => {
    await page.goto('/partners#connect');
    await settle(page);
    await page.waitForTimeout(600);
    // Client-side navigation to a page that also has a #connect section.
    await page.getByRole('button', { name: 'For Universities sections' }).hover();
    await page.locator('nav').getByRole('link', { name: 'For Universities', exact: true }).first().click();
    await expect(page).toHaveURL(/\/universities$/);
    await page.waitForTimeout(400);
    await expect(page.locator('nav a[aria-current="location"]')).toHaveCount(0);
    // Sections of the new page are tracked.
    await page.locator('#requirements').evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.3, behavior: 'instant' }));
    await page.getByRole('button', { name: 'For Universities sections' }).click();
    const current = page.locator('nav a[aria-current="location"]');
    await expect(current).toHaveCount(1);
    await expect(current).toHaveText('Requirements');
    // Back at the top, above every section, nothing is marked.
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(page.locator('nav a[aria-current="location"]')).toHaveCount(0);
});

test('clicking into a text field partly under the nav does not scroll the page', async ({ page }) => {
    await page.goto('/partners#connect');
    await settle(page);
    const field = page.locator('#company');
    const navBottom = await page.locator('nav > div').first().evaluate((el) => el.getBoundingClientRect().bottom);
    // Put the field's top edge 10px under the nav.
    await field.evaluate((el, nb) => window.scrollBy({ top: el.getBoundingClientRect().top - (nb - 10), behavior: 'instant' }), navBottom);
    const before = await page.evaluate(() => window.scrollY);
    const box = (await field.boundingBox())!;
    await page.mouse.click(box.x + 20, box.y + box.height * 0.7);
    await expect(field).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

// Text spacing is checked with the web fonts blocked and the nav in a wide
// fallback font: that is the worst case, and what people get if the fonts fail
// to load. The font is pinned (DejaVu Sans, which Ubuntu uses for system-ui;
// Verdana, with similar metrics, elsewhere) so the result doesn't depend on the
// machine: a locally installed Inter would otherwise hide the problem.
const blockWebFonts = (page: import('@playwright/test').Page) => page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
const WIDE_NAV_FONT = "nav, nav * { font-family: 'DejaVu Sans', Verdana, sans-serif !important; }";

test('with text spacing increased at 320px the menu button stays fully on screen', async ({ page }) => {
    await blockWebFonts(page);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/');
    await settle(page);
    await page.addStyleTag({ content: WIDE_NAV_FONT + '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-bottom: 2em !important; }' });
    await page.waitForTimeout(500); // nav links transition letter-spacing over 300ms
    const button = page.getByRole('button', { name: 'Open menu' });
    const box = (await button.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    // Room for its 2px focus ring too.
    expect(box.x + box.width).toBeLessThanOrEqual(320 - 3);
});

for (const width of [768, 800, 830, 1024, 1200]) test(`with text spacing increased at ${width}px every nav control stays on screen`, async ({ page }) => {
    await blockWebFonts(page);
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/');
    await settle(page);
    await page.addStyleTag({ content: WIDE_NAV_FONT + '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-bottom: 2em !important; }' });
    await page.waitForTimeout(500); // nav links transition letter-spacing over 300ms
    const offscreen = await page.locator('nav > div').first().evaluate((bar) =>
        Array.from(bar.querySelectorAll<HTMLElement>('a, button'))
            .filter((el) => el.offsetParent !== null)
            .map((el) => ({ name: el.textContent?.trim() || el.getAttribute('aria-label'), r: el.getBoundingClientRect() }))
            .filter(({ r }) => r.left < 0 || r.right > window.innerWidth)
            .map(({ name, r }) => `${name} ${Math.round(r.left)}-${Math.round(r.right)}`));
    expect(offscreen).toEqual([]);
});

test('the nav bar wraps only while its contents would overflow, and unwraps again', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && /ResizeObserver/.test(m.text())) errors.push(m.text()); });
    await blockWebFonts(page);
    await page.setViewportSize({ width: 800, height: 700 });
    await page.goto('/');
    await settle(page);
    const bar = page.locator('nav > div').first();
    await expect(bar).not.toHaveAttribute('data-wrap');
    const spacing = await page.addStyleTag({ content: WIDE_NAV_FONT + '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; }' });
    await expect(bar).toHaveAttribute('data-wrap', '');
    // Wrapped, "Sign Up" stays at the right edge, and the page keeps clear of the taller bar.
    const signUp = (await page.getByRole('link', { name: 'Sign Up' }).boundingBox())!;
    expect(signUp.x + signUp.width).toBeGreaterThan(800 - 80);
    const barHeight = await bar.evaluate((el) => el.getBoundingClientRect().height);
    await expect.poll(() => page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--nav-height')))).toBeCloseTo(barHeight, 0);
    await spacing.evaluate((el) => (el as Element).remove());
    await expect(bar).not.toHaveAttribute('data-wrap');
    expect(errors).toEqual([]);
});

test('the submenu still tracks "Get in Touch" after the form is replaced by its confirmation', async ({ page }) => {
    await page.goto('/partners#connect');
    await settle(page);
    await page.getByLabel(/Company or Organization/).fill('Acme');
    await page.getByLabel(/Your Name/).fill('Ada Lovelace');
    await page.getByLabel(/Work Email/).fill('ada@example.com');
    await page.getByLabel(/What Technology/).fill('Our analytics product.');
    await page.getByRole('button', { name: /Get in Touch/ }).click();
    await expect(page.getByRole('heading', { name: /Thanks/ })).toBeFocused();
    await page.locator('#connect').evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.3, behavior: 'instant' }));
    await page.getByRole('button', { name: 'For Partners sections' }).click();
    await expect(page.locator('nav a[aria-current="location"]')).toHaveText('Get in Touch');
});

test('changing the testimonial slide by keyboard is announced, autoplay is not', async ({ page }) => {
    await page.goto('/report');
    await settle(page);
    const status = page.locator('#tmStatus');
    await expect(status).toHaveAttribute('role', 'status');
    await expect(page.locator('#tmTrack')).toHaveAttribute('aria-live', 'off');
    await expect(status).toHaveText('');
    // While the slideshow is still playing (only held by focus), Next is announced.
    await page.getByRole('button', { name: 'Next testimonial' }).focus();
    await page.keyboard.press('Enter');
    await expect(status).toContainText('Testimonial 2 of 6: Interview-ready.');
    await page.keyboard.press('ArrowLeft');
    await expect(status).toContainText('Testimonial 1 of 6: Job offers.');
    await page.getByRole('button', { name: 'Show testimonial 4' }).click();
    await expect(status).toContainText('Testimonial 4 of 6');
    // A quote of several paragraphs is read with a space between them.
    await page.getByRole('button', { name: 'Show testimonial 5' }).click();
    await expect(status).toContainText('Testimonial 5 of 6');
    expect(await status.textContent()).not.toMatch(/[.!?][A-Z]/);
});

test('once autoplay moves on, the testimonial status no longer describes the old slide', async ({ page }) => {
    await page.clock.install();
    await page.goto('/report');
    await settle(page);
    const status = page.locator('#tmStatus');
    await page.getByRole('button', { name: 'Next testimonial' }).click();
    await expect(status).toContainText('Testimonial 2 of 6');
    // Let the slideshow resume and advance on its own.
    await page.mouse.move(0, 0);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.clock.runFor(30_000);
    await expect(page.locator('#tmCount')).not.toHaveText('2 / 6');
    await expect(status).toHaveText('');
});
