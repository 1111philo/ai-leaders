import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const LESSON_SLUGS = readdirSync(path.join(root, 'src/content/lessons'))
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.replace(/\.md$/, ''))
    .sort();

/** Every page a visitor can reach, with the <title> each should have. */
export const ROUTES: { path: string; title: RegExp }[] = [
    { path: '/', title: /^AI Leaders - Harness AI Powers/ },
    { path: '/partners', title: /^AI Leaders — For Partners$/ },
    { path: '/universities', title: /^AI Leaders — For Universities$/ },
    { path: '/lessons', title: /^AI Leaders — Curriculum Lessons$/ },
    { path: '/graduation', title: /^AI Leaders — Graduation$/ },
    { path: '/report', title: /^AI Leaders — Cohort 1 Report$/ },
    { path: '/orientation/', title: /^AI Leaders Orientation$/ },
    { path: '/does-not-exist', title: /^AI Leaders — Page not found$/ },
    { path: '/lessons/does-not-exist', title: /^AI Leaders — Lesson not found$/ },
    ...LESSON_SLUGS.map((slug) => ({ path: `/lessons/${slug}`, title: /^AI Leaders — .+/ })),
];

export const WCAG21_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

export interface StubOptions {
    waitlistOpen?: boolean;
    waitlistUnavailable?: boolean;
    waitlistPostError?: string;
}

/**
 * Stubs the third-party services the site calls, so tests are deterministic
 * and need no network: the plato wait list API, Google reCAPTCHA v3, the
 * WordPress mShots screenshot service and analytics.
 */
export async function installStubs(context: BrowserContext, opts: StubOptions = {}) {
    await context.route(/googletagmanager\.com|google-analytics\.com/, (r) => r.fulfill({ status: 204, body: '' }));
    await context.route(/www\.(google|gstatic)\.com\/recaptcha/, (r) => r.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.grecaptcha={ready:function(cb){cb()},execute:function(){return Promise.resolve("test-token")}};',
    }));
    await context.route(/s\.wordpress\.com\/mshots/, (r) => r.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="#334"/></svg>',
    }));
    await context.route(/plato\.courses\/v1\/(waitlist|groups|user-fields)$/, async (route) => {
        if (opts.waitlistUnavailable) return route.fulfill({ status: 503, body: '' });
        const url = route.request().url();
        const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
        if (url.endsWith('/waitlist')) {
            if (route.request().method() === 'POST') {
                return opts.waitlistPostError ? json({ error: opts.waitlistPostError }, 400) : json({ ok: true });
            }
            return json({ open: opts.waitlistOpen !== false });
        }
        if (url.endsWith('/groups')) return json({ userGroups: ['University of Illinois Chicago', 'Louisiana Tech University', 'Other'] });
        return json({
            userFields: [
                { id: 'portfolio', label: 'Portfolio URL', type: 'link', required: false },
                { id: 'linkedin', label: 'LinkedIn', type: 'link', required: false },
                { id: 'github', label: 'GitHub', type: 'link', required: false },
                { id: 'employer', label: 'Employer', type: 'text', required: false },
                { id: 'job_title', label: 'Job Title', type: 'text', required: false },
                { id: 'phone', label: 'Phone', type: 'phone', required: true },
                { id: 'status', label: 'Student Status', type: 'dropdown', required: true, options: ['Undergraduate', 'Graduate', 'Alumni'] },
            ],
        });
    });
}

export const test = base.extend<{ stubOptions: StubOptions }>({
    stubOptions: [{}, { option: true }],
    context: async ({ context, stubOptions }, provide) => {
        await installStubs(context, stubOptions);
        await provide(context);
    },
    page: async ({ page }, provide) => {
        // Browser pop-ups (alert/prompt/confirm) are not accessible replacements
        // for inline messages; any that appears fails the test.
        page.on('dialog', async (dialog) => {
            await dialog.dismiss();
            throw new Error(`Unexpected ${dialog.type()} dialog: ${dialog.message()}`);
        });
        await provide(page);
    },
});

export { expect };

/** Runs axe-core with the WCAG 2.0/2.1 A and AA rules and returns the violations, summarized. */
export async function axeViolations(page: Page, include?: string) {
    // @axe-core/playwright is typed against its own playwright-core release; the
    // Page API it uses is the same, so bridge the nominal type difference.
    let builder = new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]['page'] }).withTags(WCAG21_AA_TAGS);
    if (include) builder = builder.include(include);
    const results = await builder.analyze();
    return results.violations.map((v) => ({
        rule: v.id,
        help: v.help,
        nodes: v.nodes.map((n) => `${n.target.join(' ')} :: ${(n.failureSummary || '').split('\n').slice(1, 2).join(' ').trim()}`),
    }));
}

/** Waits for the page to settle: fonts, the router's render and the banner's entrance. */
export async function settle(page: Page) {
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);
}
