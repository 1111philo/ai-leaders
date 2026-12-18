import { test, expect, settle } from './fixtures';
import type { Page } from '@playwright/test';

// WCAG 2.2.2 Pause, Stop, Hide: moving content that starts automatically and
// lasts more than five seconds needs a way to stop it. The site's decorative
// animations now finish within five seconds; with "reduce motion" they don't run.

const PAGES = ['/', '/partners', '/universities', '/lessons', '/report', '/graduation'];

/** Snapshot of everything that could be animating: inline styles set by
 *  framer-motion, and CSS/Web Animations still running. */
const motionSnapshot = (page: Page) =>
    page.evaluate(() => {
        const styles = Array.from(document.querySelectorAll<HTMLElement>('main *, [aria-label="Announcement"], [aria-label="Announcement"] *'))
            .map((el) => `${el.style.transform}|${el.style.opacity}|${el.style.background}|${el.style.backgroundPosition}`)
            .join(';');
        const running = document.getAnimations()
            .filter((a) => a.playState === 'running')
            .map((a) => {
                const target = (a.effect as KeyframeEffect | null)?.target as Element | null;
                const where = [target, target?.parentElement].map((el) => `${el?.tagName}.${el?.getAttribute('class') ?? ''}`).join(' < ');
                return `${where} (${a.effect?.getComputedTiming().iterations})`;
            });
        return { styles, running };
    });

for (const path of PAGES) {
    test(`${path}: nothing is still moving after five seconds`, async ({ page }) => {
        await page.goto(path);
        await settle(page);
        await page.waitForTimeout(5000);
        const a = await motionSnapshot(page);
        await page.waitForTimeout(600);
        const b = await motionSnapshot(page);
        expect(b.styles, 'framer-motion styles are still changing').toBe(a.styles);
        // The /report testimonial carousel autoplays but has a Pause button
        // (and starts paused with reduced motion), so its progress bar is allowed.
        expect(b.running.filter((r) => !r.includes('tm-'))).toEqual([]);
    });
}

test.describe('with reduced motion requested', () => {
    test.use({ colorScheme: 'dark', reducedMotion: 'reduce' });

    for (const path of PAGES) {
        test(`${path}: no decorative animation runs`, async ({ page }) => {
            await page.goto(path);
            await settle(page);
            const a = await motionSnapshot(page);
            await page.waitForTimeout(800);
            const b = await motionSnapshot(page);
            expect(b.styles).toBe(a.styles);
            expect(b.running).toEqual([]);
        });
    }

    test('smooth scrolling is turned off', async ({ page }) => {
        await page.goto('/');
        expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
    });
});
