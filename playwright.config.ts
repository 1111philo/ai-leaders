import { defineConfig, devices } from '@playwright/test';

// Accessibility regression tests (WCAG 2.1 AA). Run with: npm run test:a11y
//
// The site is built in a test configuration (reCAPTCHA test key; Slack, email,
// Google Sheets and Gemini disabled) into dist-a11y/ and served with
// `vite preview`. Third-party endpoints (plato.courses, reCAPTCHA, portfolio
// screenshots) are stubbed in tests/a11y/fixtures.ts, so the suite runs offline.
const PORT = 4317;

export default defineConfig({
    testDir: 'tests/a11y',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : 'list',
    use: {
        baseURL: `http://127.0.0.1:${PORT}`,
        trace: 'off',
    },
    projects: [
        { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    ],
    webServer: {
        command: `npm run build:a11y && npx vite preview --outDir dist-a11y --port ${PORT} --strictPort --host 127.0.0.1`,
        url: `http://127.0.0.1:${PORT}/`,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
        env: {
            VITE_RECAPTCHA_SITE_KEY: 'test-key',
            VITE_DISABLE_SLACK: 'true',
            VITE_DISABLE_EMAIL: 'true',
            VITE_DISABLE_GOOGLE_SHEETS: 'true',
            VITE_DISABLE_GEMINI: 'true',
        },
    },
});
