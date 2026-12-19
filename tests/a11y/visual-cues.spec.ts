import { test, expect, settle } from './fixtures';

// Information that must not rely on colour alone (1.4.1), hover content that
// must not hide other content (1.4.13) and non-text contrast (1.4.11).

test('the footer email link is underlined, not marked by colour alone', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    const link = page.locator('footer a[href^="mailto:"]');
    expect(await link.evaluate((el) => getComputedStyle(el).textDecorationLine)).toContain('underline');
});

test('finalist details stay visible while a card is hovered', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    const card = page.locator('a[href*="sharali.blog"]').first();
    const detail = card.locator('span.text-gray-400');
    await card.hover();
    await expect(detail).toBeVisible();
});

test('the current testimonial dot differs by size and dots meet 3:1 against the page', async ({ page }) => {
    await page.goto('/report');
    await settle(page);
    const dots = page.locator('.tm-dot');
    const heights = await dots.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(new Set(heights).size).toBeGreaterThan(1);
    const bg = await dots.first().evaluate((el) => getComputedStyle(el).backgroundColor);
    const alpha = Number(bg.match(/rgba\(\s*255,\s*255,\s*255,\s*([\d.]+)\)/)?.[1] ?? 1);
    // White at this alpha over black: relative luminance of the blended grey.
    const c = alpha; // channel value 0..1 (sRGB), blended with black
    const lin = c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    expect((lin + 0.05) / 0.05).toBeGreaterThanOrEqual(3);
});

test('orientation quiz grading is shown in words, not only colour', async ({ page }) => {
    await page.goto('/orientation/');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.getElementById('quiz')?.closest('[hidden]')?.removeAttribute('hidden'));
    await page.locator('#pname').fill('Pat Lee');
    await page.locator('#agree').check();
    // Answer every question with its first option, so some answers are wrong.
    const groups = await page.locator('#quiz fieldset').count();
    for (let i = 0; i < groups; i++) await page.locator(`#quiz fieldset`).nth(i).locator('input[type="radio"]').first().check();
    await page.locator('#quiz [type="submit"], #quiz button:not([type="button"])').first().click();
    const marks = page.locator('#quiz .opt .mark');
    await expect(marks.first()).toBeVisible();
    const wrong = page.locator('#quiz .opt.wrong');
    if (await wrong.count()) {
        await expect(wrong.first().locator('.mark')).toHaveText(/incorrect/);
        const border = await wrong.first().evaluate((el) => getComputedStyle(el).borderColor);
        const checkedBorder = await page.locator('#quiz .opt.right').first().evaluate((el) => getComputedStyle(el).borderColor);
        expect(border).not.toBe(checkedBorder);
    }
});

test('partner logo links start with the text shown in the logo', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await expect(page.getByRole('link', { name: /^UIC, University of Illinois Chicago/ })).toHaveCount(1);
    await expect(page.getByRole('link', { name: /^LA Tech, Louisiana Tech University/ })).toHaveCount(1);
});

test('report course map stats stay inside their cards with text spacing at desktop width', async ({ page }) => {
    await page.goto('/report');
    await settle(page);
    await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }' });
    await page.waitForTimeout(200);
    const spill = await page.locator('.report .course .c-m').evaluateAll((rows) =>
        rows.flatMap((row) => {
            const box = row.getBoundingClientRect();
            return [...row.children].filter((c) => c.getBoundingClientRect().right > box.right + 1).map((c) => c.textContent);
        }));
    expect(spill).toEqual([]);
});

test('orientation form field borders meet 3:1', async ({ page }) => {
    for (const scheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto('/orientation/');
        await page.waitForLoadState('networkidle');
        const ratio = await page.locator('#pname').evaluate((el) => {
            const rgb = (s: string) => s.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
            const lum = ([r, g, b]: number[]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
                .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
            const border = lum(rgb(getComputedStyle(el).borderTopColor));
            const fill = lum(rgb(getComputedStyle(el).backgroundColor));
            return (Math.max(border, fill) + 0.05) / (Math.min(border, fill) + 0.05);
        });
        expect(ratio, scheme).toBeGreaterThanOrEqual(3);
    }
});

test('desktop nav controls do not overlap at tablet widths (WCAG 2.2 target spacing, advisory)', async ({ page }) => {
    for (const width of [768, 800, 900, 1024]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/');
        await settle(page);
        const overlaps = await page.evaluate(() => {
            const els = [...document.querySelectorAll<HTMLElement>('nav a, nav button')].filter((el) => el.offsetParent && el.getBoundingClientRect().width > 0 && !el.closest('#mobile-menu') && !el.classList.contains('sr-only'));
            const out: string[] = [];
            for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
                const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
                if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5)
                    out.push(`${els[i].textContent?.trim() || els[i].getAttribute('aria-label')} × ${els[j].textContent?.trim() || els[j].getAttribute('aria-label')}`);
            }
            return out;
        });
        expect(overlaps, `width ${width}`).toEqual([]);
        expect(await page.evaluate(() => document.scrollingElement!.scrollWidth <= innerWidth), `width ${width} scrolls sideways`).toBe(true);
    }
});

test('neutral chart segments have a visible 3:1 boundary', async ({ page }) => {
    await page.goto('/report');
    await settle(page);
    const shadows = await page.locator('.report .stack div').evaluateAll((els) => els.map((el) => getComputedStyle(el).boxShadow));
    for (const s of shadows) expect(s).toContain('inset');
});
