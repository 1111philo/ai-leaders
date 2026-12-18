// Loads the curriculum lessons from src/content/lessons/*.md once, at module
// load. The files are bundled eagerly, so lessons are available on the first
// render: no "Loading lesson..." flash, and an unknown slug can be reported as
// not found straight away instead of waiting forever.

export interface Lesson {
    slug: string;
    id: string;
    title: string;
    domain: string;
    progression: string;
    masteryCriteria: string;
    /** Markdown body without the frontmatter and without the leading "# Title". */
    body: string;
    /** The whole file, frontmatter included (context for the AI tutor). */
    raw: string;
}

const FRONTMATTER = /---\n([\s\S]*?)\n---/;

function parseFrontmatter(raw: string): Record<string, string> {
    const match = raw.match(FRONTMATTER);
    const fields: Record<string, string> = {};
    (match ? match[1] : '').split('\n').forEach((line) => {
        const [key, ...rest] = line.split(':');
        if (!key || rest.length === 0) return;
        let value = rest.join(':').trim();
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        fields[key.trim()] = value;
    });
    return fields;
}

const compareIds = (a: string, b: string) => {
    const pa = a.split('.').map(Number);
    const pb = b.split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const diff = (pa[i] || 0) - (pb[i] || 0);
        if (diff !== 0) return diff;
    }
    return 0;
};

const modules = import.meta.glob('../content/lessons/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const lessons: Lesson[] = Object.entries(modules)
    .map(([path, raw]) => {
        const slug = path.split('/').pop()?.replace(/\.md$/, '') || '';
        const fm = parseFrontmatter(raw);
        const body = raw.replace(FRONTMATTER, '').trim().replace(/^#\s+.*?\n/, '');
        return {
            slug,
            id: fm.id || '',
            title: fm.title || slug,
            domain: fm.domain || '',
            progression: fm.progression || '',
            masteryCriteria: fm.mastery_criteria || '',
            body,
            raw,
        };
    })
    .sort((a, b) => compareIds(a.id, b.id));

export const getLessons = (): Lesson[] => lessons;

export const getLesson = (slug: string | undefined): Lesson | undefined =>
    slug ? lessons.find((l) => l.slug === slug) : undefined;

/** "0. Foundations" -> "Foundations" */
export const domainName = (domain: string) => domain.replace(/^\d+\.\s*/, '');
