#!/usr/bin/env node
// Regenerates public/ai-leaders-cohort-2-syllabus.pdf from the HTML syllabus in
// src/content/report/report.html (Appendix A of /report), as a TAGGED PDF.
//
// Why: the previous PDF was printed from the browser without tags, with no
// document language, and with the title "AI Leaders Cohort 1 Report"
// (WCAG 1.3.1, 2.4.2, 3.1.1 via PDF techniques PDF1/PDF9/PDF16/PDF18/PDF19).
// Chromium can emit a tagged PDF (structure tree built from the accessibility
// tree), so printing the same HTML with tagging on keeps one source of truth.
//
// The printed file is then post-processed (scripts/pdf-ua-fixups.mjs) so it
// passes the veraPDF PDF/UA-1 machine checks.
//
// Usage: npm run build && npm run build:syllabus-pdf
// Then check it: npx playwright test pdf.spec.ts

import { preview } from 'vite';
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { applyPdfUaFixups } from './pdf-ua-fixups.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public', 'ai-leaders-cohort-2-syllabus.pdf');
const TITLE = 'AI Leaders Cohort 2 Course Syllabus & Pacing Guide';

const server = await preview({ root, preview: { port: 0, host: '127.0.0.1' }, logLevel: 'warn' });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
try {
    const page = await browser.newPage();
    // No analytics from the build machine. Web fonts are kept (Inter, as on the site).
    await page.route(/googletagmanager|google-analytics/, (r) => r.abort());
    await page.goto(new URL('/report', url).href, { waitUntil: 'networkidle' });

    const moduleHeadings = await page.evaluate((title) => {
        document.title = title;
        document.documentElement.lang = 'en';
        const wrap = document.querySelector('.report .wrap');
        const syllabus = document.getElementById('syllabus');
        if (!wrap || !syllabus) throw new Error('Syllabus section not found in /report');
        // Print the syllabus alone, without the site chrome.
        wrap.replaceChildren(syllabus);
        document.body.replaceChildren(wrap.closest('.report'));
        // In /report the syllabus is an appendix (h3/h4). As a standalone
        // document its title is the top heading and its sections are level 2.
        // aria-level changes the tags without touching the styling.
        syllabus.querySelector('.syl-title')?.setAttribute('aria-level', '1');
        syllabus.querySelectorAll('.syl h4.sh').forEach((h) => h.setAttribute('aria-level', '2'));
        syllabus.querySelectorAll('.syl-mod h5').forEach((h) => h.setAttribute('aria-level', '3'));
        // The scrollable viewer is an on-screen widget; drop its region role.
        const body = syllabus.querySelector('#sylBody');
        body?.removeAttribute('role');
        body?.removeAttribute('aria-label');
        body?.removeAttribute('tabindex');
        // "Appendix A ·" only makes sense inside the report.
        syllabus.querySelectorAll('.tag-app').forEach((el) => el.remove());
        // Tabular figures swap "≤" for an alternate glyph that Chromium can
        // only map to a private-use code point, so the tag text would read
        // "12 weeks". The plain glyph maps to U+2264.
        syllabus.querySelectorAll('.syl-facts b').forEach((b) => {
            if (b.textContent?.includes('≤')) b.style.fontVariantNumeric = 'normal';
        });
        // Module headings are two stacked blocks, which Chromium tags as
        // "MODULE 0Foundations"; their intended text goes in /ActualText.
        return Array.from(syllabus.querySelectorAll('.syl-mod h5')).map((h) =>
            `${h.querySelector('.mn')?.textContent?.trim()}: ${h.querySelector('.mt')?.textContent?.trim()}`);
    }, TITLE);

    await page.emulateMedia({ media: 'print' });
    // Make sure every Inter weight used by the syllabus has loaded.
    await page.evaluate(async () => {
        const weights = ['400', '500', '600', '700'];
        await Promise.all(weights.map((w) => document.fonts.load(`${w} 16px Inter`)));
        await document.fonts.ready;
    });
    await page.pdf({
        path: out,
        format: 'Letter',
        printBackground: true,
        tagged: true,
        outline: true,
        margin: { top: '0.5in', bottom: '0.5in', left: '0.5in', right: '0.5in' },
    });
    const fixed = await applyPdfUaFixups(await readFile(out), {
        title: 'AI Leaders Cohort 2 Course Syllabus & Pacing Guide',
        lang: 'en',
        actualText: { H3: moduleHeadings },
    });
    await writeFile(out, fixed.bytes);
    console.log(`Wrote ${path.relative(root, out)} (${fixed.wrapped} untagged items marked as artifacts)`);
} finally {
    await browser.close();
    await new Promise((resolve) => server.httpServer.close(resolve));
}
