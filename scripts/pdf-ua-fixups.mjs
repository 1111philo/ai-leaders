// Post-processing for the tagged PDF that Chromium prints, closing the gaps a
// PDF/UA-1 validator (veraPDF) reports for Chromium output:
//
// 1. Decorative content Chromium leaves outside the tag tree (backgrounds,
//    borders, the aria-hidden section numbers and CSS list counters) is wrapped
//    in /Artifact marked content, so assistive technology knows to skip it
//    (PDF/UA-1 7.1, test 3; WCAG technique PDF4).
// 2. Chromium's non-standard Strong and Em structure types are role-mapped to
//    the standard Span type (PDF/UA-1 7.1, test 5).
// 3. List items whose children are not Lbl/LBody (Chromium puts a heading or
//    paragraph straight inside LI) get their children wrapped in LBody
//    (PDF/UA-1 7.2, test 20).
//    The structure parent tree is updated to match, so content still resolves
//    to the element that now holds it (ISO 32000-1 14.7.4.4).
// 4. Headings whose text Chromium runs together ("MODULE 0" + "Foundations")
//    get /ActualText with the intended words, given by the caller.
// 5. An XMP metadata stream carrying the title, language and PDF/UA
//    identifier is added (PDF/UA-1 7.1, test 8).
//
// Only page content streams are rewritten, and only operators that are not
// already inside marked content, so the tagged text is not touched.

import { PDFDocument, PDFName, PDFArray, PDFDict, PDFRef, PDFNumber, PDFRawStream, PDFHexString, decodePDFRawStream } from 'pdf-lib';

const PATH_START = new Set(['m', 're']);
const PATH_PAINT = new Set(['f', 'F', 'f*', 'S', 's', 'B', 'B*', 'b', 'b*']);
const PATH_PARTS = new Set(['m', 'l', 'c', 'v', 'y', 'h', 're', 'W', 'W*']);
const TEXT_SHOW = new Set(['Tj', 'TJ', "'", '"']);

/** Splits a content stream into [operands, operator] pairs, keeping source text. */
function tokenize(src) {
    const ops = [];
    let operands = [];
    let i = 0;
    const n = src.length;
    const isWs = (c) => c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\0';
    const isDelim = (c) => '()<>[]{}/%'.includes(c);
    while (i < n) {
        const c = src[i];
        if (isWs(c)) { i++; continue; }
        if (c === '%') { while (i < n && src[i] !== '\n' && src[i] !== '\r') i++; continue; }
        const start = i;
        if (c === '(') {
            let depth = 0;
            for (; i < n; i++) {
                if (src[i] === '\\') { i++; continue; }
                if (src[i] === '(') depth++;
                else if (src[i] === ')' && --depth === 0) { i++; break; }
            }
            operands.push(src.slice(start, i));
        } else if (c === '<' && src[i + 1] === '<') {
            let depth = 0;
            for (; i < n; i++) {
                if (src[i] === '<' && src[i + 1] === '<') { depth++; i++; }
                else if (src[i] === '>' && src[i + 1] === '>') { depth--; i++; if (depth === 0) { i++; break; } }
                else if (src[i] === '<') { // hex string: its '>' must not end the dictionary
                    const end = src.indexOf('>', i);
                    if (end < 0) throw new Error('Unterminated hex string in content stream.');
                    i = end;
                }
                else if (src[i] === '(') { // skip strings inside dictionaries
                    let d = 0;
                    for (; i < n; i++) {
                        if (src[i] === '\\') { i++; continue; }
                        if (src[i] === '(') d++;
                        else if (src[i] === ')' && --d === 0) break;
                    }
                }
            }
            operands.push(src.slice(start, i));
        } else if (c === '<') {
            const end = src.indexOf('>', i);
            if (end < 0) throw new Error('Unterminated hex string in content stream.');
            i = end + 1;
            operands.push(src.slice(start, i));
        } else if (c === '[') {
            let depth = 0;
            for (; i < n; i++) {
                if (src[i] === '\\') { i++; continue; }
                if (src[i] === '(') { // strings may contain brackets
                    let d = 0;
                    for (; i < n; i++) {
                        if (src[i] === '\\') { i++; continue; }
                        if (src[i] === '(') d++;
                        else if (src[i] === ')' && --d === 0) break;
                    }
                    continue;
                }
                if (src[i] === '[') depth++;
                else if (src[i] === ']' && --depth === 0) { i++; break; }
            }
            operands.push(src.slice(start, i));
        } else if (c === '/') {
            i++;
            while (i < n && !isWs(src[i]) && !isDelim(src[i])) i++;
            operands.push(src.slice(start, i));
        } else {
            while (i < n && !isWs(src[i]) && !isDelim(src[i])) i++;
            const word = src.slice(start, i);
            // A stray ')', '>', ']', '{' or '}' would otherwise never be consumed.
            if (word === '') throw new Error(`Unexpected '${c}' in content stream at offset ${i}.`);
            if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word) || word === 'true' || word === 'false' || word === 'null') {
                operands.push(word);
            } else {
                if (word === 'BI') throw new Error('Inline images are not supported by the PDF/UA fix-ups.');
                ops.push({ operands, op: word });
                operands = [];
            }
        }
    }
    return ops;
}

const serialize = (o) => (o.operands.length ? o.operands.join(' ') + ' ' : '') + o.op;

/** Wraps painting operators that sit outside any marked content in /Artifact. */
export function markUntaggedAsArtifact(src) {
    const ops = tokenize(src);
    const out = [];
    let depth = 0;
    let wrapped = 0;
    for (let k = 0; k < ops.length; k++) {
        const o = ops[k];
        if (o.op === 'BDC' || o.op === 'BMC') depth++;
        if (o.op === 'EMC') depth--;
        if (depth === 0 && PATH_START.has(o.op)) {
            // A path object runs from its first construction operator to its
            // painting operator; marked content may only surround it whole.
            let j = k;
            while (j < ops.length && PATH_PARTS.has(ops[j].op)) j++;
            const group = ops.slice(k, j + 1).map(serialize).join('\n');
            if (j < ops.length && PATH_PAINT.has(ops[j].op)) {
                out.push(`/Artifact BMC\n${group}\nEMC`);
                wrapped++;
            } else {
                out.push(group); // a clipping path ("n"): nothing is painted
            }
            k = j;
            continue;
        }
        if (depth === 0 && (o.op === 'Do' || o.op === 'sh' || TEXT_SHOW.has(o.op))) {
            out.push(`/Artifact BMC\n${serialize(o)}\nEMC`);
            wrapped++;
            continue;
        }
        out.push(serialize(o));
    }
    return { content: out.join('\n'), wrapped };
}

function xmp({ title, lang }) {
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:dc="http://purl.org/dc/elements/1.1/"
    xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/">
   <dc:format>application/pdf</dc:format>
   <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${esc(title)}</rdf:li></rdf:Alt></dc:title>
   <dc:language><rdf:Bag><rdf:li>${esc(lang)}</rdf:li></rdf:Bag></dc:language>
   <pdfuaid:part>1</pdfuaid:part>
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

/**
 * Returns a function that points a structure parent tree entry at a new
 * element: for marked content, entry `key` (a page's /StructParents) at index
 * `mcid`; for an object reference (mcid undefined), entry `key` itself.
 */
function parentTreeUpdater(doc) {
    const root = doc.catalog.lookup(PDFName.of('StructTreeRoot'), PDFDict);
    const tree = root.lookup(PDFName.of('ParentTree'));
    const find = (node, key) => {
        if (!(node instanceof PDFDict)) return null;
        const nums = node.lookup(PDFName.of('Nums'));
        if (nums instanceof PDFArray) {
            for (let i = 0; i + 1 < nums.size(); i += 2) {
                const k = nums.lookup(i);
                if (k instanceof PDFNumber && k.asNumber() === key) return { nums, index: i + 1 };
            }
        }
        const kids = node.lookup(PDFName.of('Kids'));
        if (kids instanceof PDFArray) {
            for (let i = 0; i < kids.size(); i++) {
                const found = find(kids.lookup(i), key);
                if (found) return found;
            }
        }
        return null;
    };
    return (key, mcid, elementRef) => {
        const found = find(tree, key);
        if (!found) throw new Error(`No structure parent tree entry ${key}.`);
        if (mcid === undefined) { found.nums.set(found.index, elementRef); return; }
        const value = found.nums.lookup(found.index);
        const array = value instanceof PDFArray ? value : null;
        if (!array || mcid >= array.size()) throw new Error(`No parent tree slot for MCID ${mcid} under entry ${key}.`);
        array.set(mcid, elementRef);
    };
}

/** Wraps non-Lbl/LBody children of every LI structure element in an LBody. */
export function wrapListItemBodies(doc) {
    const ctx = doc.context;
    const S = PDFName.of('S');
    const K = PDFName.of('K');
    const P = PDFName.of('P');
    const Pg = PDFName.of('Pg');
    const setParent = parentTreeUpdater(doc);
    // The parent tree key for marked content: the /StructParents of the
    // content stream it is in, a page or (for an MCR with /Stm) a form XObject.
    const structParents = (holder) => {
        const resolved = holder instanceof PDFRef ? ctx.lookup(holder) : holder;
        const dict = resolved instanceof PDFDict ? resolved : resolved?.dict;
        const sp = dict instanceof PDFDict ? dict.lookup(PDFName.of('StructParents')) : null;
        if (!(sp instanceof PDFNumber)) throw new Error('Marked content in a stream without /StructParents.');
        return sp.asNumber();
    };
    const isStructElem = (d) => d instanceof PDFDict && d.get(S) instanceof PDFName;
    let wrapped = 0;
    const visit = (item, seen = new Set()) => {
        // Structure elements are usually indirect objects, but may be direct.
        const ref = item instanceof PDFRef ? item : null;
        if (ref && seen.has(ref.toString())) return;
        if (ref) seen.add(ref.toString());
        const node = ref ? ctx.lookup(ref) : item;
        if (!isStructElem(node)) return;
        const kids = node.get(K);
        const list = kids instanceof PDFArray ? kids.asArray() : kids ? [kids] : [];
        const isPart = (k) => {
            const d = k instanceof PDFRef ? ctx.lookup(k) : k;
            return isStructElem(d) && [PDFName.of('Lbl'), PDFName.of('LBody')].includes(d.get(S));
        };
        if (node.get(S) === PDFName.of('LI') && list.some((k) => !isPart(k))) {
            // A new LBody points back at its LI with /P, which needs a reference.
            if (!ref) throw new Error('A list item that is a direct object has content outside Lbl/LBody; it cannot be wrapped.');
            const pg = node.get(Pg);
            // Re-parent what moves into `bodyRef`: child elements via /P,
            // marked content and annotations via the structure parent tree.
            const reparent = (k, bodyRef) => {
                if (k instanceof PDFNumber) { setParent(structParents(pg), k.asNumber(), bodyRef); return; }
                const d = k instanceof PDFRef ? ctx.lookup(k) : k;
                if (!(d instanceof PDFDict)) return;
                if (d.get(S)) { d.set(P, bodyRef); return; }
                const type = d.get(PDFName.of('Type'));
                if (type === PDFName.of('MCR')) {
                    const holder = d.get(PDFName.of('Stm')) ?? d.get(Pg) ?? pg;
                    setParent(structParents(holder), d.lookup(PDFName.of('MCID'), PDFNumber).asNumber(), bodyRef);
                } else if (type === PDFName.of('OBJR')) {
                    const obj = d.lookup(PDFName.of('Obj'));
                    const sp = obj instanceof PDFDict ? obj.lookup(PDFName.of('StructParent')) : null;
                    if (sp instanceof PDFNumber) setParent(sp.asNumber(), undefined, bodyRef);
                }
            };
            // Each run of loose content becomes an LBody in the same place, so
            // the reading order (WCAG 1.3.2) is unchanged.
            const result = [];
            let run = [];
            const flush = () => {
                if (!run.length) return;
                const body = ctx.obj({ Type: 'StructElem', S: 'LBody', P: ref });
                body.set(K, ctx.obj(run));
                if (pg) body.set(Pg, pg);
                const bodyRef = ctx.register(body);
                run.forEach((k) => reparent(k, bodyRef));
                result.push(bodyRef);
                run = [];
            };
            for (const k of list) {
                if (isPart(k)) { flush(); result.push(k); } else run.push(k);
            }
            flush();
            node.set(K, ctx.obj(result));
            wrapped++;
        }
        for (const k of list) visit(k, seen);
    };
    const root = doc.catalog.lookup(PDFName.of('StructTreeRoot'), PDFDict);
    const top = root.get(K);
    for (const k of top instanceof PDFArray ? top.asArray() : [top]) visit(k);
    return wrapped;
}

/**
 * Sets /ActualText on the structure elements of type `type`, in document
 * order, to the given texts. Throws if the counts differ, so a change to the
 * source can't silently mislabel headings.
 */
export function setActualText(doc, type, texts) {
    const ctx = doc.context;
    const found = [];
    const visit = (k, seen) => {
        if (k instanceof PDFRef) {
            if (seen.has(k.toString())) return;
            seen.add(k.toString());
        }
        const node = k instanceof PDFRef ? ctx.lookup(k) : k;
        if (!(node instanceof PDFDict) || !(node.get(PDFName.of('S')) instanceof PDFName)) return;
        if (node.get(PDFName.of('S')) === PDFName.of(type)) found.push(node);
        const kids = node.get(PDFName.of('K'));
        for (const kid of kids instanceof PDFArray ? kids.asArray() : kids ? [kids] : []) visit(kid, seen);
    };
    const root = doc.catalog.lookup(PDFName.of('StructTreeRoot'), PDFDict);
    const top = root.get(PDFName.of('K'));
    const seen = new Set();
    for (const k of top instanceof PDFArray ? top.asArray() : [top]) visit(k, seen);
    if (found.length !== texts.length) throw new Error(`Expected ${texts.length} ${type} elements, found ${found.length}.`);
    found.forEach((node, i) => node.set(PDFName.of('ActualText'), PDFHexString.fromText(texts[i])));
    return found.length;
}

/**
 * Rewrites bookmark titles. Chromium builds them from rendered text, so a
 * heading made of stacked blocks ("MODULE 0" over "Foundations") comes out
 * as "MODULE 0Foundations". `rename` maps an old title to a new one.
 */
export function renameOutlineItems(doc, rename) {
    const outlines = doc.catalog.lookup(PDFName.of('Outlines'), PDFDict);
    if (!outlines) return 0;
    let changed = 0;
    const walk = (ref) => {
        while (ref) {
            const item = doc.context.lookup(ref, PDFDict);
            const title = item.lookup(PDFName.of('Title'));
            const text = title && typeof title.decodeText === 'function' ? title.decodeText() : null;
            const next = text != null ? rename(text) : null;
            if (next && next !== text) {
                item.set(PDFName.of('Title'), PDFHexString.fromText(next));
                changed++;
            }
            walk(item.get(PDFName.of('First')));
            ref = item.get(PDFName.of('Next'));
        }
    };
    walk(outlines.get(PDFName.of('First')));
    return changed;
}

/** Applies all fix-ups to PDF bytes and returns the new bytes. */
export async function applyPdfUaFixups(bytes, { title, lang = 'en', actualText = {} }) {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const ctx = doc.context;
    let wrapped = 0;

    for (const page of doc.getPages()) {
        const contents = page.node.Contents();
        const streams = contents instanceof PDFArray ? contents.asArray().map((r) => ctx.lookup(r)) : [contents];
        const text = streams
            .map((s) => Buffer.from(s instanceof PDFRawStream ? decodePDFRawStream(s).decode() : s.getContents()).toString('latin1'))
            .join('\n');
        const result = markUntaggedAsArtifact(text);
        wrapped += result.wrapped;
        const stream = ctx.flateStream(Buffer.from(result.content, 'latin1'));
        page.node.set(PDFName.of('Contents'), ctx.register(stream));
    }

    wrapListItemBodies(doc);
    for (const [type, texts] of Object.entries(actualText)) setActualText(doc, type, texts);
    // "MODULE 0Foundations" -> "Module 0: Foundations"
    renameOutlineItems(doc, (t) => t.replace(/^MODULE (\d+)(?=\S)/, 'Module $1: '));

    const structRoot = doc.catalog.lookup(PDFName.of('StructTreeRoot'), PDFDict);
    const roleMap = structRoot.lookup(PDFName.of('RoleMap')) ?? ctx.obj({});
    roleMap.set(PDFName.of('Strong'), PDFName.of('Span'));
    roleMap.set(PDFName.of('Em'), PDFName.of('Span'));
    structRoot.set(PDFName.of('RoleMap'), roleMap);

    const metadata = ctx.stream(xmp({ title, lang }), { Type: 'Metadata', Subtype: 'XML' });
    doc.catalog.set(PDFName.of('Metadata'), ctx.register(metadata));

    const out = await doc.save({ useObjectStreams: true });
    return { bytes: out, wrapped };
}
