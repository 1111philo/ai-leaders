import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFArray, PDFBool, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRef, PDFString, PDFHexString, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { markUntaggedAsArtifact, setActualText, wrapListItemBodies } from '../../scripts/pdf-ua-fixups.mjs';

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
    // pdf-lib's classes have non-public constructors, so type the result from
    // the class's prototype rather than with InstanceType.
    const lookup = <C extends typeof PDFDict | typeof PDFArray>(v: unknown, type: C): C['prototype'] | undefined => {
        const resolved = v instanceof PDFRef ? pdf.context.lookup(v) : v;
        return resolved instanceof type ? (resolved as C['prototype']) : undefined;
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

test('the artifact fix-up neither hangs nor mis-parses edge-case content', () => {
    // Run in a child process with a time limit: an infinite loop in the
    // tokenizer is synchronous, so the test timeout alone could not stop it.
    const script = `
        import { markUntaggedAsArtifact } from ${JSON.stringify(path.join(root, 'scripts/pdf-ua-fixups.mjs'))};
        const out = {};
        // A hex string just before the end of a property dictionary.
        out.hexDict = markUntaggedAsArtifact('/Span <</ActualText <FEFF0041>>> BDC BT (A) Tj ET EMC 0 0 1 1 re f');
        for (const [key, src] of Object.entries({ stray: 'BT (A) Tj ) ET', unterminated: 'BT <0041 Tj ET' })) {
            try { markUntaggedAsArtifact(src); out[key] = 'no error'; } catch (e) { out[key] = 'error'; }
        }
        console.log(JSON.stringify(out));
    `;
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], { timeout: 10_000, encoding: 'utf8' });
    expect(run.error, 'the tokenizer did not finish within 10 seconds').toBeUndefined();
    const out = JSON.parse(run.stdout);
    expect(out.hexDict.wrapped).toBe(1); // only the trailing fill
    expect(out.hexDict.content).toContain('/Span <</ActualText <FEFF0041>>> BDC');
    expect(out.stray).toBe('error');
    expect(out.unterminated).toBe('error');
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

/** Every structure element in the syllabus PDF, with the element that holds it. */
async function structElements() {
    const pdf = await PDFDocument.load(readFileSync(PDF_PATH), { updateMetadata: false });
    const ctx = pdf.context;
    const elements: { ref: PDFRef; dict: PDFDict; type: string }[] = [];
    const seen = new Set<string>();
    const visit = (k: unknown) => {
        if (!(k instanceof PDFRef) || seen.has(k.toString())) return;
        seen.add(k.toString());
        const dict = ctx.lookup(k);
        if (!(dict instanceof PDFDict)) return;
        const s = dict.get(PDFName.of('S'));
        if (s instanceof PDFName) elements.push({ ref: k, dict, type: s.decodeText() });
        const kids = dict.get(PDFName.of('K'));
        for (const kid of kids instanceof PDFArray ? kids.asArray() : [kids]) visit(kid);
    };
    const root = pdf.catalog.lookup(PDFName.of('StructTreeRoot'), PDFDict);
    const top = root.get(PDFName.of('K'));
    for (const k of top instanceof PDFArray ? top.asArray() : [top]) visit(k);
    return { pdf, ctx, root, elements };
}

test('the module headings in the syllabus PDF have their words separated', async () => {
    const { elements } = await structElements();
    const headings = elements.filter((e) => e.type === 'H3').map((e) => text(e.dict.get(PDFName.of('ActualText'))));
    expect(headings).toEqual([
        'Module 0: Foundations', 'Module 1: AI Leadership', 'Module 2: WordPress', 'Module 3: Success Skills', 'Module 4: Job Placement',
    ]);
});

test('marked content in list bodies resolves to the LBody that holds it', async () => {
    // The structure parent tree maps each piece of page content back to its
    // element (ISO 32000-1 14.7.4.4); it must follow content moved into LBody.
    const { ctx, root, elements } = await structElements();
    const parentTree = new Map<number, unknown>();
    const walkTree = (node: unknown) => {
        const dict = node instanceof PDFRef ? ctx.lookup(node) : node;
        if (!(dict instanceof PDFDict)) return;
        const nums = dict.lookup(PDFName.of('Nums'));
        if (nums instanceof PDFArray) for (let i = 0; i + 1 < nums.size(); i += 2) parentTree.set((nums.lookup(i) as PDFNumber).asNumber(), nums.lookup(i + 1));
        const kids = dict.lookup(PDFName.of('Kids'));
        if (kids instanceof PDFArray) kids.asArray().forEach(walkTree);
    };
    walkTree(root.get(PDFName.of('ParentTree')));
    let checked = 0;
    for (const body of elements.filter((e) => e.type === 'LBody')) {
        const kids = body.dict.get(PDFName.of('K'));
        const pageRef = body.dict.get(PDFName.of('Pg'));
        for (const kid of kids instanceof PDFArray ? kids.asArray() : [kids]) {
            if (!(kid instanceof PDFNumber)) continue;
            const pageDict = ctx.lookup(pageRef as PDFRef, PDFDict);
            const entry = parentTree.get((pageDict.lookup(PDFName.of('StructParents')) as PDFNumber).asNumber());
            expect(entry).toBeInstanceOf(PDFArray);
            expect((entry as PDFArray).get(kid.asNumber())?.toString()).toBe(body.ref.toString());
            checked++;
        }
    }
    expect(checked).toBeGreaterThan(0);
});

test('no text in the syllabus PDF maps to private-use characters', async () => {
    // A glyph mapped to the Private Use Area is unreadable to assistive
    // technology ("≤12" was read as "12").
    const pdf = await PDFDocument.load(readFileSync(PDF_PATH), { updateMetadata: false });
    const offenders: string[] = [];
    for (const [index, page] of pdf.getPages().entries()) {
        const fonts = page.node.Resources()?.lookup(PDFName.of('Font'));
        if (!(fonts instanceof PDFDict)) continue;
        for (const [name, ref] of fonts.entries()) {
            const font = pdf.context.lookup(ref);
            const cmap = font instanceof PDFDict ? font.lookup(PDFName.of('ToUnicode')) : undefined;
            if (!(cmap instanceof PDFRawStream)) continue;
            const src = Buffer.from(decodePDFRawStream(cmap).decode()).toString('latin1');
            const pua = [...src.matchAll(/<([0-9A-Fa-f]{4})>/g)].map((m) => parseInt(m[1], 16)).filter((u) => u >= 0xe000 && u <= 0xf8ff);
            if (pua.length) offenders.push(`page ${index + 1} ${name.decodeText()}: ${pua.map((u) => u.toString(16)).join(', ')}`);
        }
    }
    expect(offenders).toEqual([]);
});

test('the list-body fix-up keeps the parent tree right for every kind of content it moves', async () => {
    // A synthetic tagged PDF covering what Chromium doesn't produce today but
    // the fix-up must still handle: marked content inside a form XObject (MCR
    // with /Stm), content on another page, an annotation (OBJR), a child
    // element, a direct-object Lbl, and a parent tree split into Kids.
    const doc = await PDFDocument.create();
    const ctx = doc.context;
    const p1 = doc.addPage();
    const p2 = doc.addPage();
    p1.node.set(PDFName.of('StructParents'), PDFNumber.of(0));
    p2.node.set(PDFName.of('StructParents'), PDFNumber.of(1));
    const xobj = ctx.register(ctx.stream('', { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 1, 1], StructParents: 3 }));
    const annot = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 10, 10], StructParent: 2 }));
    const [rootRef, docRef, listRef, itemRef, childRef, h3a] = [0, 1, 2, 3, 4, 5].map(() => ctx.nextRef());
    const lbl = ctx.obj({ Type: 'StructElem', S: 'Lbl', P: itemRef, Pg: p1.ref, K: 0 }); // direct object
    const onOtherPage = ctx.obj({ Type: 'MCR', Pg: p2.ref, MCID: 0 });
    const inXObject = ctx.obj({ Type: 'MCR', Pg: p1.ref, Stm: xobj, MCID: 0 });
    const objr = ctx.obj({ Type: 'OBJR', Obj: annot, Pg: p1.ref });
    ctx.assign(itemRef, ctx.obj({ Type: 'StructElem', S: 'LI', P: listRef, Pg: p1.ref, K: [lbl, 1, onOtherPage, inXObject, objr, childRef] }));
    ctx.assign(childRef, ctx.obj({ Type: 'StructElem', S: 'P', P: itemRef, Pg: p1.ref, K: 2 }));
    ctx.assign(listRef, ctx.obj({ Type: 'StructElem', S: 'L', P: docRef, K: [itemRef] }));
    ctx.assign(h3a, ctx.obj({ Type: 'StructElem', S: 'H3', P: docRef, Pg: p2.ref, K: 1 }));
    const directH3 = ctx.obj({ Type: 'StructElem', S: 'H3', P: docRef, Pg: p2.ref, K: 2 });
    ctx.assign(docRef, ctx.obj({ Type: 'StructElem', S: 'Document', P: rootRef, K: [listRef, h3a, directH3] }));
    const page1 = ctx.obj([itemRef, itemRef, childRef]);
    const page2 = ctx.register(ctx.obj([itemRef, h3a, docRef]));
    const xobjArr = ctx.obj([itemRef]);
    const leafA = ctx.register(ctx.obj({ Limits: [0, 0], Nums: [0, page1] }));
    const leafB = ctx.register(ctx.obj({ Limits: [1, 3], Nums: [1, page2, 2, itemRef, 3, xobjArr] }));
    ctx.assign(rootRef, ctx.obj({ Type: 'StructTreeRoot', K: docRef, ParentTree: ctx.obj({ Kids: [ctx.register(ctx.obj({ Limits: [0, 3], Kids: [leafA, leafB] }))] }), ParentTreeNextKey: 4 }));
    doc.catalog.set(PDFName.of('StructTreeRoot'), rootRef);

    expect(wrapListItemBodies(doc)).toBe(1);
    const item = ctx.lookup(itemRef, PDFDict);
    const kids = item.lookup(PDFName.of('K'), PDFArray).asArray();
    expect(kids[0]).toBe(lbl); // the direct Lbl is kept as the label, not wrapped
    expect(kids).toHaveLength(2);
    const bodyRef = kids[1] as PDFRef;
    expect(ctx.lookup(bodyRef, PDFDict).get(PDFName.of('S'))).toBe(PDFName.of('LBody'));
    expect(page1.get(0)).toBe(itemRef); // the Lbl stays put, so its entry is not rewritten
    expect(page1.get(1)).toBe(bodyRef); // integer MCID on the LI's page
    expect(ctx.lookup(page2, PDFArray).get(0)).toBe(bodyRef); // MCR on another page
    expect(xobjArr.get(0)).toBe(bodyRef); // MCR inside the form XObject
    expect(ctx.lookup(leafB, PDFDict).lookup(PDFName.of('Nums'), PDFArray).get(3)).toBe(bodyRef); // OBJR
    expect(ctx.lookup(childRef, PDFDict).get(PDFName.of('P'))).toBe(bodyRef);

    // ActualText reaches direct-object elements too, and a count mismatch throws.
    expect(setActualText(doc, 'H3', ['A', 'B'])).toBe(2);
    expect(text(directH3.get(PDFName.of('ActualText')))).toBe('B');
    expect(() => setActualText(doc, 'H3', ['only one'])).toThrow(/Expected 1 H3 elements, found 2/);
});

test('the list-body fix-up keeps loose content in reading order and rejects what it cannot fix', async () => {
    const build = async (kids: (c: PDFDocument['context'], page: PDFRef, item: PDFRef) => unknown[], direct = false) => {
        const doc = await PDFDocument.create();
        const ctx = doc.context;
        const page = doc.addPage();
        page.node.set(PDFName.of('StructParents'), PDFNumber.of(0));
        const [rootRef, listRef, itemRef] = [0, 1, 2].map(() => ctx.nextRef());
        const item = ctx.obj({ Type: 'StructElem', S: 'LI', P: listRef, Pg: page.ref, K: kids(ctx, page.ref, itemRef) as never });
        if (!direct) ctx.assign(itemRef, item);
        ctx.assign(listRef, ctx.obj({ Type: 'StructElem', S: 'L', P: rootRef, K: [direct ? item : itemRef] }));
        const slots = ctx.obj([itemRef, itemRef, itemRef, itemRef]);
        ctx.assign(rootRef, ctx.obj({ Type: 'StructTreeRoot', K: listRef, ParentTree: ctx.obj({ Nums: [0, slots] }), ParentTreeNextKey: 1 }));
        doc.catalog.set(PDFName.of('StructTreeRoot'), rootRef);
        return { doc, ctx, itemRef, slots };
    };
    const types = (ctx: PDFDocument['context'], itemRef: PDFRef) =>
        ctx.lookup(itemRef, PDFDict).lookup(PDFName.of('K'), PDFArray).asArray().map((k) => {
            const d = ctx.lookup(k as PDFRef, PDFDict);
            const kk = d.get(PDFName.of('K'));
            return `${(d.get(PDFName.of('S')) as PDFName).decodeText()}(${kk instanceof PDFArray ? kk.asArray().map(String).join(',') : String(kk)})`;
        });

    // [MCID 0, Lbl(1), LBody(2), MCID 3]: loose content before and after the
    // existing parts stays where it was.
    const a = await build((ctx, pg, item) => [
        0,
        ctx.register(ctx.obj({ Type: 'StructElem', S: 'Lbl', P: item, Pg: pg, K: 1 })),
        ctx.register(ctx.obj({ Type: 'StructElem', S: 'LBody', P: item, Pg: pg, K: 2 })),
        3,
    ]);
    expect(wrapListItemBodies(a.doc)).toBe(1);
    expect(types(a.ctx, a.itemRef)).toEqual(['LBody(0)', 'Lbl(1)', 'LBody(2)', 'LBody(3)']);
    const kids = a.ctx.lookup(a.itemRef, PDFDict).lookup(PDFName.of('K'), PDFArray);
    expect(a.slots.get(0)).toBe(kids.get(0));
    expect(a.slots.get(3)).toBe(kids.get(3));

    // A list item that is a direct object can't be pointed at by a new LBody.
    const b = await build(() => [0], true);
    expect(() => wrapListItemBodies(b.doc)).toThrow(/direct object/);
});
