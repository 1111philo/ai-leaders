import { test, expect } from '@playwright/test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown, { type Components } from 'react-markdown';
import { createServer, type ViteDevServer } from 'vite';

// AI tutor replies are markdown written by a model, so they can contain
// anything. These render a reply the way LessonChat does. The renderer is
// loaded through Vite, because Playwright compiles JSX in imported files for
// its component testing, which React itself can't render.
let vite: ViteDevServer;
let components: Components;
test.beforeAll(async () => {
    vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'silent' });
    ({ TUTOR_MARKDOWN_COMPONENTS: components } = await vite.ssrLoadModule('/src/lib/tutorMarkdown.tsx'));
});
test.afterAll(async () => { await vite?.close(); });

const render = (markdown: string) =>
    renderToStaticMarkup(createElement(ReactMarkdown, { components }, markdown));

test('tutor reply headings never become page headings', () => {
    const html = render('# Big title\n\n## Step 1\n\n###### Small');
    expect(html).not.toMatch(/<h[1-6]/);
    expect(html).toContain('<p><strong>Big title</strong></p>');
    expect(html).toContain('<p><strong>Small</strong></p>');
});

test('tutor reply web links open in a new tab and say so', () => {
    const external = render('[here](//example.com/x "Example")');
    expect(external).toContain('target="_blank"');
    expect(external).toContain('title="Example"');
    expect(external).toContain('(opens in a new tab)');
    const html = render('[the guide](https://example.com/guide)');
    expect(html).toContain('href="https://example.com/guide"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('<span class="sr-only"> (opens in a new tab)</span>');
});

test('other tutor reply links behave normally, and unsafe ones are plain text', () => {
    for (const md of ['[frag](#section)', '[page](/lessons)', '[mail](mailto:help@example.com)']) {
        const html = render(md);
        expect(html, md).toMatch(/<a href="[^"]+">/);
        expect(html, md).not.toContain('target=');
        expect(html, md).not.toContain('opens in a new tab');
    }
    for (const md of ['[x]()', '[js](javascript:alert(1))']) {
        const html = render(md);
        expect(html, md).not.toContain('<a');
        expect(html, md).toContain('<span>');
    }
});
