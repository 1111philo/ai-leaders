import type { Components } from 'react-markdown';

// How AI tutor replies (markdown) are rendered.
// - A heading in a reply would land in the page outline under "AI Tutor"
//   (often as a second h1), so headings are shown as bold paragraphs instead
//   (WCAG 1.3.1, 2.4.6).
// - Web links (http, https or protocol-relative) open in a new tab, which is
//   announced, so the conversation isn't lost. Other links (in-page, relative, mailto) behave normally, and a
//   link whose address was removed as unsafe (react-markdown blanks
//   javascript: URLs) is shown as plain text rather than a link to this page.
const asBoldParagraph: Components['h1'] = ({ children }) => <p><strong>{children}</strong></p>;

export const TUTOR_MARKDOWN_COMPONENTS: Components = {
    h1: asBoldParagraph, h2: asBoldParagraph, h3: asBoldParagraph, h4: asBoldParagraph, h5: asBoldParagraph, h6: asBoldParagraph,
    a: ({ href, title, children }) => {
        if (!href) return <span>{children}</span>;
        // http(s) and protocol-relative ("//host/path") addresses leave the site.
        if (!/^(https?:)?\/\//i.test(href)) return <a href={href} title={title}>{children}</a>;
        return (
            <a href={href} title={title} target="_blank" rel="noopener noreferrer">
                {children}<span className="sr-only"> (opens in a new tab)</span>
            </a>
        );
    },
};
