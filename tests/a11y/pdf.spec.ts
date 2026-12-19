import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFArray, PDFBool, PDFDict, PDFDocument, PDFName, PDFRef, PDFString, PDFHexString, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
// @ts-expect-error -- plain JavaScript build helper without type declarations
import { markUntaggedAsArtifact } from '../../scripts/pdf-ua-fixups.mjs';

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
    // The five course modules are level-3 headings under 'Module breakdown'.
    expect(types.filter((t) => t === 'H3').length).toBe(5);
    expect(types.indexOf('H2')).toBeLessThan(types.indexOf('H3'));
    expect(types).toContain('L');
    expect(types).toContain('LI');
    expect(types).toContain('P');
    for (const figure of tags.filter((t) => t.type === 'Figure')) {
        expect(figure.alt, 'every Figure has alternative text').toBeTruthy();
    }
});

test('the syllabus PDF carries PDF/UA metadata and maps its custom tags', async () => {
    const pdf = await PDFDocument.load(readFileSync(PDF_PATH), { updateMetadata: false });
    const ctx = pdf.context;
    const metadata = ctx.lookup(pdf.catalog.get(PDFName.of('Metadata')));
    expect(metadata, 'XMP metadata stream').toBeTruthy();
    const xmp = Buffer.from(decodePDFRawStream(metadata as PDFRawStream).decode()).toString('utf8');
    expect(xmp).toContain('<pdfuaid:part>1</pdfuaid:part>');
    expect(xmp).toContain('AI Leaders Cohort 2 Course Syllabus &amp; Pacing Guide');

    const structRoot = pdf.catalog.lookup(PDFName.of('StructTreeRoot'), PDFDict);
    const roleMap = structRoot.lookup(PDFName.of('RoleMap'), PDFDict);
    expect(roleMap.get(PDFName.of('Strong'))).toBe(PDFName.of('Span'));
    expect(roleMap.get(PDFName.of('Em'))).toBe(PDFName.of('Span'));
});

test('no page content in the syllabus PDF sits outside tags or artifacts', async () => {
    const pdf = await PDFDocument.load(readFileSync(PDF_PATH), { updateMetadata: false });
    for (const [index, page] of pdf.getPages().entries()) {
        const contents = page.node.Contents();
        const streams = contents instanceof PDFArray ? contents.asArray().map((r) => pdf.context.lookup(r)) : [contents];
        for (const stream of streams) {
            const src = Buffer.from(decodePDFRawStream(stream as PDFRawStream).decode()).toString('latin1');
            // Re-running the fix-up on already fixed content must find nothing to wrap.
            expect(markUntaggedAsArtifact(src).wrapped, `page ${index + 1}`).toBe(0);
        }
    }
});

test('the artifact fix-up wraps only content outside marked content', () => {
    const src = [
        'q 1 0 0 1 0 0 cm',
        '0 0 10 10 re f',
        '/P <</MCID 0>> BDC BT /F1 12 Tf (Hello) Tj ET EMC',
        'BT /F1 12 Tf (01) Tj ET',
        '0 0 5 5 re W n',
        '/Im1 Do Q',
    ].join('\n');
    const { content, wrapped } = markUntaggedAsArtifact(src);
    expect(wrapped).toBe(3); // the fill, the "01" text and the image
    expect(content).toContain('/Artifact BMC\n0 0 10 10 re\nf\nEMC');
    expect(content).toContain('/Artifact BMC\n(01) Tj\nEMC');
    expect(content).toContain('/Artifact BMC\n/Im1 Do\nEMC');
    expect(content).toContain('(Hello) Tj'); // tagged text is untouched
    expect(content).not.toContain('/Artifact BMC\n(Hello)');
    expect(content).toContain('0 0 5 5 re\nW\nn'); // clipping paths are not wrapped
});

test('the syllabus PDF bookmarks have readable titles', async () => {
    const pdf = await PDFDocument.load(readFileSync(PDF_PATH), { updateMetadata: false });
    const titles: string[] = [];
    const walk = (ref: unknown) => {
        while (ref) {
            const item = pdf.context.lookup(ref as PDFRef, PDFDict);
            const t = item.lookup(PDFName.of('Title'));
            titles.push(t instanceof PDFString || t instanceof PDFHexString ? t.decodeText() : '');
            walk(item.get(PDFName.of('First')));
            ref = item.get(PDFName.of('Next'));
        }
    };
    walk(pdf.catalog.lookup(PDFName.of('Outlines'), PDFDict).get(PDFName.of('First')));
    expect(titles).toContain('Module 0: Foundations');
    expect(titles.filter((t) => /^MODULE \d\S/.test(t))).toEqual([]);
    expect(titles.length).toBe(12); // H1, six H2s and five module H3s
});
