// Motion and focus helpers shared across the site.
//
// WCAG 2.2.2 (Pause, Stop, Hide) and the user's "reduce motion" setting both
// matter here: any smooth scrolling or decorative animation must calm down when
// the operating system asks for reduced motion.

export const prefersReducedMotion = (): boolean =>
    typeof window !== 'undefined' &&
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** 'smooth' normally, 'auto' (an instant jump) when reduced motion is on. */
export const scrollBehavior = (): ScrollBehavior => (prefersReducedMotion() ? 'auto' : 'smooth');

/**
 * Moves keyboard focus to an element without scrolling it a second time.
 * Non-interactive targets (headings, sections) get tabIndex=-1 so they can take
 * focus without joining the Tab order.
 */
export function focusElement(el: HTMLElement) {
    if (el.tabIndex < 0 && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
}

/**
 * Scrolls a section into view and moves focus there, so keyboard and screen
 * reader users continue from the section they asked for (WCAG 2.4.3) instead of
 * from the link they activated.
 */
export function scrollToAndFocus(el: HTMLElement, options: ScrollIntoViewOptions = {}) {
    el.scrollIntoView({ behavior: scrollBehavior(), ...options });
    focusElement(el);
}

export function scrollToIdAndFocus(id: string, options?: ScrollIntoViewOptions) {
    const el = document.getElementById(id);
    if (el) scrollToAndFocus(el, options);
}

/**
 * Click handler for an in-page link such as href="#apply": scrolls to the
 * section (respecting reduced motion), moves focus into it and records the
 * hash in the address bar.
 */
export function jumpToSection(e: { preventDefault: () => void }, id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    scrollToAndFocus(el);
    window.history.pushState(null, '', `#${id}`);
}
