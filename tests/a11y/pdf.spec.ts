import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFArray, PDFBool, PDFDict, PDFDocument, PDFName, PDFRef, PDFString, PDFHexString } from 'pdf-lib';

// The Cohort 2 syllabus PDF linked from /report. Title II covers conventional
// electronic documents as well as web pages. Checks follow WCAG 2.1 via the
// PDF techniques: tagged structure (PDF9, PDF21 lists), document language
// (PDF16), title shown in the window (PDF18), alternative text (PDF1).
// Regenerate with: npm run build && npm run build:syllabus-pdf

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PDF_PATH = path.join(root, 'public/ai-leaders-cohort-2-syllabus.pdf');

const text = (v: unknown) => (v instanceof PDFString || v instanceof PDFHexString ? v.decodeText() : undefined);

test('the Cohort 2 syllabus PDF is tagged, titled and has a language', async () => {
    const pdf = await PDFDocument.load(readFileSync(PDF_PATH), { updateMetadata: false });
    const catalog = pdf.catalog;
    const lookup = <T>(v: unknown, type: new (...args: never[]) => T): T | undefined => {
        const resolved = v instanceof PDFRef ? pdf.context.lookup(v) : v;
        return resolved instanceof type ? resolved : undefined;
    };

    expect(pdf.getTitle()).toBe('AI Leaders Cohort 2 Course Syllabus & Pacing Guide');
    expect(text(catalog.get(PDFName.of('Lang')))).toBe('en');

    const markInfo = lookup(catalog.get(PDFName.of('MarkInfo')), PDFDict);
    expect(markInfo?.get(PDFName.of('Marked'))).toBe(PDFBool.True);

    const prefs = lookup(catalog.get(PDFName.of('ViewerPreferences')), PDFDict);
    expect(prefs?.get(PDFName.of('DisplayDocTitle'))).toBe(PDFBool.True);

    // Walk the structure tree and collect the tags in reading order.
    const structRoot = lookup(catalog.get(PDFName.of('StructTreeRoot')), PDFDict);
    expect(structRoot, 'StructTreeRoot').toBeDefined();
    const tags: { type: string; alt?: string }[] = [];
    const walk = (node: unknown) => {
        const dict = lookup(node, PDFDict);
        const arr = lookup(node, PDFArray);
        if (arr) return arr.asArray().forEach(walk);
        if (!dict) return;
        const s = dict.get(PDFName.of('S'));
        if (s instanceof PDFName) tags.push({ type: s.decodeText(), alt: text(dict.get(PDFName.of('Alt'))) });
        walk(dict.get(PDFName.of('K')));
    };
    walk(structRoot!.get(PDFName.of('K')));

    const types = tags.map((t) => t.type);
    expect(types.filter((t) => t === 'H1')).toHaveLength(1);
    expect(types.filter((t) => t === 'H2').length).toBe(6);
    expect(types.indexOf('H1')).toBeLessThan(types.indexOf('H2'));
    expect(types).toContain('L');
    expect(types).toContain('LI');
    expect(types).toContain('P');
    for (const figure of tags.filter((t) => t.type === 'Figure')) {
        expect(figure.alt, 'every Figure has alternative text').toBeTruthy();
    }
});
