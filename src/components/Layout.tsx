
import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import AnnouncementBanner from './AnnouncementBanner';
import { focusElement, scrollBehavior, scrollToAndFocus } from '../lib/motion';

const SlackIcon = ({ className }: { className?: string }) => (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
        <path d="M3.362 10.11c0 .926-.756 1.681-1.681 1.681S0 11.036 0 10.111.756 8.43 1.68 8.43h1.682zm.846 0c0-.924.756-1.68 1.681-1.68s1.681.756 1.681 1.68v4.21c0 .924-.756 1.68-1.68 1.68a1.685 1.685 0 0 1-1.682-1.68zM5.89 3.362c-.926 0-1.682-.756-1.682-1.681S4.964 0 5.89 0s1.68.756 1.68 1.68v1.682zm0 .846c.924 0 1.68.756 1.68 1.681S6.814 7.57 5.89 7.57H1.68C.757 7.57 0 6.814 0 5.89c0-.926.756-1.682 1.68-1.682zm6.749 1.682c0-.926.755-1.682 1.68-1.682S16 4.964 16 5.889s-.756 1.681-1.68 1.681h-1.681zm-.848 0c0 .924-.755 1.68-1.68 1.68A1.685 1.685 0 0 1 8.43 5.89V1.68C8.43.757 9.186 0 10.11 0c.926 0 1.681.756 1.681 1.68zm-1.681 6.748c.926 0 1.682.756 1.682 1.681S11.036 16 10.11 16s-1.681-.756-1.681-1.68v-1.682h1.68zm0-.847c-.924 0-1.68-.755-1.68-1.68s.756-1.681 1.68-1.681h4.21c.924 0 1.68.756 1.68 1.68 0 .926-.756 1.681-1.68 1.681z" />
    </svg>
);

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isScrolled, setIsScrolled] = useState(false);
    const [active, setActive] = useState({ path: '', id: '' });
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const menuButtonRef = useRef<HTMLButtonElement>(null);
    // Which desktop submenu is showing. Driven by state rather than CSS
    // :hover/:focus-within so the submenu is genuinely absent from the DOM when
    // closed — a visibility:hidden submenu can't receive focus, which left these
    // links unreachable by keyboard.
    const [openMenu, setOpenMenu] = useState<string | null>(null);

    // The nav is fixed, so the banner below it needs a top offset equal to the
    // nav bar's height. Measure it instead of hardcoding: the height differs
    // between breakpoints (the mobile menu button is taller than the desktop
    // CTA) and would drift if the nav's contents ever change. We measure the
    // inner bar, not the <nav>, since the expanded mobile menu lives inside it.
    const navBarRef = useRef<HTMLDivElement>(null);
    const [navHeight, setNavHeight] = useState<number>();

    useEffect(() => {
        const bar = navBarRef.current;
        if (!bar) return;
        // With wider text than designed for (a fallback font, or increased
        // text spacing; WCAG 1.4.12) the bar's contents can overflow it and push
        // "Sign Up" or the menu button off screen. Only then is the bar allowed
        // to wrap onto a second row, so the usual layout is unchanged.
        const overflows = () => {
            const wrapped = bar.hasAttribute('data-wrap');
            if (wrapped) bar.removeAttribute('data-wrap');
            const result = bar.scrollWidth > bar.clientWidth + 1;
            if (wrapped) bar.setAttribute('data-wrap', '');
            return result;
        };
        let frame = 0;
        const updateWrap = () => {
            // Next frame: changing the layout inside the ResizeObserver callback
            // would trigger a "ResizeObserver loop" error.
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => bar.toggleAttribute('data-wrap', overflows()));
        };
        const measure = () => {
            updateWrap();
            const height = bar.getBoundingClientRect().height;
            setNavHeight(height);
            // Exposed to CSS so scroll-padding-top keeps focused elements and
            // scrolled-to sections out from under the fixed nav (WCAG 2.4.7).
            document.documentElement.style.setProperty('--nav-height', `${height}px`);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(bar);
        // The bar's own size doesn't change when its text gets wider, but its
        // children's do.
        for (const child of Array.from(bar.children)) observer.observe(child);
        return () => {
            observer.disconnect();
            cancelAnimationFrame(frame);
        };
    }, []);

    const location = useLocation();
    const activeSection = active.path === location.pathname ? active.id : '';

    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 20);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Track which of this page's sections is in the middle of the viewport, so
    // the submenu can mark it. Re-run on every route change: each page has its
    // own sections, and an id like "connect" exists on more than one page. The
    // marker is keyed to the path it was measured on, so it never carries over
    // to another page (WCAG 1.3.1, 4.1.2).
    useEffect(() => {
        const path = location.pathname;
        const ids = ['about', 'faq', 'apply', 'offer', 'platform', 'case-study', 'process', 'connect', 'benefits', 'requirements'];
        let sections: HTMLElement[] = [];
        const visible = new Set<HTMLElement>();

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                const el = entry.target as HTMLElement;
                if (entry.isIntersecting) visible.add(el);
                else visible.delete(el);
            });
            // The first section (in page order) crossing the middle band, or none.
            const current = sections.find((el) => visible.has(el));
            setActive({ path, id: current?.id ?? '' });
        }, { root: null, rootMargin: '-40% 0px -40% 0px', threshold: 0 });

        // A section can be replaced while the page is open (a form's success
        // panel takes over #connect), so keep the observed set in step.
        const collect = () => {
            const next = ids
                .map((id) => document.getElementById(id))
                .filter((el): el is HTMLElement => el !== null)
                .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
            if (next.length === sections.length && next.every((el, i) => el === sections[i])) return;
            sections.filter((el) => !next.includes(el)).forEach((el) => { observer.unobserve(el); visible.delete(el); });
            next.filter((el) => !sections.includes(el)).forEach((el) => observer.observe(el));
            sections = next;
        };
        collect();
        const mutations = new MutationObserver(collect);
        mutations.observe(document.body, { childList: true, subtree: true });
        return () => {
            observer.disconnect();
            mutations.disconnect();
        };
    }, [location.pathname]);

    // Close the mobile menu whenever the route or hash changes.
    useEffect(() => {
        setIsMobileMenuOpen(false);
    }, [location.pathname, location.hash]);

    // While the mobile menu is open, lock body scroll and allow Escape to close it.
    useEffect(() => {
        if (!isMobileMenuOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsMobileMenuOpen(false);
                // The menu (and whatever in it had focus) is about to unmount.
                menuButtonRef.current?.focus();
            }
        };
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = '';
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [isMobileMenuOpen]);

    // Browsers only scroll a newly focused element if it is off-screen, so a
    // control sitting under the fixed nav stays hidden (common when tabbing
    // backwards). Nudge the page so the focused element clears the nav
    // (WCAG 2.4.7; 2.4.11 in WCAG 2.2).
    useEffect(() => {
        // Keyboard focus only: nudging on a mouse click or tap would move the
        // target from under the pointer and swallow the click (or break a text
        // selection). :focus-visible alone can't tell, because text fields
        // match it on mouse focus too, so track the last input modality.
        let pointerActive = false;
        const onPointerDown = () => { pointerActive = true; };
        const onKeyDown = () => { pointerActive = false; };
        const onFocusIn = (e: FocusEvent) => {
            const el = e.target as HTMLElement | null;
            const bar = navBarRef.current;
            if (!el || !bar || el === document.body || el.closest('nav')) return;
            if (getComputedStyle(el).position === 'fixed') return; // e.g. the skip link
            if (pointerActive || !el.matches(':focus-visible')) return;
            const navBottom = bar.getBoundingClientRect().bottom;
            const rect = el.getBoundingClientRect();
            if (rect.height === 0 || rect.top >= navBottom) return;
            // Skip elements taller than the space below the nav (e.g. <main>
            // when focused by a route change): their top is in view already.
            if (rect.height > window.innerHeight - navBottom) return;
            window.scrollBy({ top: rect.top - navBottom - 12, behavior: 'instant' });
        };
        document.addEventListener('pointerdown', onPointerDown, true);
        document.addEventListener('keydown', onKeyDown, true);
        document.addEventListener('focusin', onFocusIn);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown, true);
            document.removeEventListener('keydown', onKeyDown, true);
            document.removeEventListener('focusin', onFocusIn);
        };
    }, []);

    // A submenu opened by hovering must be dismissible without moving the
    // pointer (WCAG 1.4.13), so listen for Escape on the document, not only
    // when focus is inside the menu item.
    useEffect(() => {
        if (!openMenu) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            const item = document.activeElement?.closest('nav li');
            setOpenMenu(null);
            item?.querySelector<HTMLButtonElement>('button[aria-expanded]')?.focus();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [openMenu]);

    // Single-page navigation doesn't load a new document, so the browser keeps
    // the old scroll position and focus is left on a link that no longer exists.
    // On every route change: start the new page at the top and move focus to
    // its h1 (or to <main>), which screen readers announce (WCAG 2.4.3, 4.1.3).
    // With a #hash, scroll to and focus that section instead. The previous path
    // is tracked in a ref so the first render (and StrictMode's double effect)
    // leaves focus alone.
    const navigationType = useNavigationType();
    const mainRef = useRef<HTMLElement>(null);
    const previousPath = useRef(location.pathname);

    useEffect(() => {
        const pathChanged = previousPath.current !== location.pathname;
        previousPath.current = location.pathname;
        if (!pathChanged && !location.hash) return;

        if (location.hash) {
            // A malformed escape (e.g. "#100%") must not crash the page.
            let id = location.hash.substring(1);
            try { id = decodeURIComponent(id); } catch { /* use the raw fragment */ }
            // Wait a tick for the destination page to render.
            const timer = setTimeout(() => {
                const el = document.getElementById(id);
                if (el) scrollToAndFocus(el);
            }, 100);
            return () => clearTimeout(timer);
        }

        // Back/forward: let the browser restore the old position.
        if (navigationType !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
        const frame = requestAnimationFrame(() => {
            const main = mainRef.current;
            if (!main) return;
            const heading = main.querySelector<HTMLElement>('h1');
            focusElement(heading ?? main);
        });
        return () => cancelAnimationFrame(frame);
    }, [location.pathname, location.hash, navigationType]);

    const primaryNav = [
        {
            name: 'For Students',
            path: '/',
            links: [
                { name: 'About', href: '/#about', id: 'about' },
                { name: 'The Platform', href: '/#platform', id: 'platform' },
                { name: 'FAQ', href: '/#faq', id: 'faq' },
            ],
        },
        {
            name: 'For Partners',
            path: '/partners',
            links: [
                { name: 'What We Offer', href: '/partners#offer', id: 'offer' },
                { name: 'Case Study', href: '/partners#case-study', id: 'case-study' },
                { name: 'Partnership Process', href: '/partners#process', id: 'process' },
                { name: 'Get in Touch', href: '/partners#connect', id: 'connect' },
            ],
        },
        {
            name: 'For Universities',
            path: '/universities',
            links: [
                { name: 'Benefits', href: '/universities#benefits', id: 'benefits' },
                { name: 'Requirements', href: '/universities#requirements', id: 'requirements' },
                { name: 'Partnership Process', href: '/universities#process', id: 'process' },
                { name: 'Get in Touch', href: '/universities#connect', id: 'connect' },
            ],
        },
    ];

    // Smooth-scroll when the target section already exists on the current page.
    // `fromMobileMenu`: the open menu locks page scrolling, so wait until it
    // has closed (and released the lock) before scrolling to the section.
    const handleAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string, fromMobileMenu = false) => {
        const [path, id] = href.split('#');
        if (id && location.pathname === (path || '/')) {
            e.preventDefault();
            const el = document.getElementById(id);
            if (el) {
                window.history.pushState(null, '', href);
                if (fromMobileMenu) {
                    setIsMobileMenuOpen(false);
                    window.setTimeout(() => scrollToAndFocus(el), 50);
                } else {
                    scrollToAndFocus(el);
                }
            }
        }
    };

    return (
        <div className="min-h-screen flex flex-col bg-black text-white selection:bg-white selection:text-black">
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-white focus:text-black focus:font-semibold"
            >
                Skip to main content
            </a>
            <nav
                aria-label="Main navigation"
                onBlur={(e) => {
                    // Tabbing past the last menu link would otherwise move focus
                    // onto page content hidden behind the open menu (WCAG 2.4.3).
                    const next = e.relatedTarget as Node | null;
                    if (isMobileMenuOpen && next && !e.currentTarget.contains(next)) setIsMobileMenuOpen(false);
                }}
                className={`fixed w-full z-50 transition-all duration-300 ${isScrolled ? 'bg-black/80 backdrop-blur-md border-b border-white/30' : 'bg-transparent'}`}>
                <div ref={navBarRef} className="group/navbar container mx-auto px-4 md:px-6 py-4 flex justify-between items-center gap-x-1 md:gap-x-4 gap-y-2 data-[wrap]:flex-wrap">
                    <Link to="/" className="text-xl md:text-2xl font-bold tracking-tighter cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior() })}>AI LEADERS</Link>
                    <ul className="hidden md:flex md:space-x-5 lg:space-x-8 text-sm font-medium list-none m-0 p-0">
                        {primaryNav.map((item) => (
                            <li
                                key={item.path}
                                className="relative py-2 flex items-center gap-1"
                                onMouseEnter={() => setOpenMenu(item.path)}
                                onMouseLeave={() => setOpenMenu(null)}
                                onBlur={(e) => {
                                    // Close once focus leaves the item entirely.
                                    if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpenMenu(null);
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Escape' && openMenu === item.path) {
                                        setOpenMenu(null);
                                        (e.currentTarget.querySelector('button') as HTMLElement | null)?.focus();
                                    }
                                }}
                            >
                                {/* The page link is just a link — it navigates, it doesn't pop up. */}
                                <Link
                                    to={item.path}
                                    className={`transition-all duration-300 ${location.pathname === item.path
                                        ? 'text-white border-b border-white'
                                        : 'text-zinc-300 hover:text-white'
                                        }`}
                                    aria-current={location.pathname === item.path ? 'page' : undefined}
                                >
                                    {item.name}
                                </Link>
                                {/* Separate control owns the disclosure, so aria-expanded
                                    describes something that actually expands. */}
                                <button
                                    type="button"
                                    aria-expanded={openMenu === item.path}
                                    aria-label={`${item.name} sections`}
                                    onClick={() => setOpenMenu(openMenu === item.path ? null : item.path)}
                                    className="p-1.5 -my-1.5 text-zinc-300 hover:text-white transition-colors rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                >
                                    <svg
                                        className={`w-3 h-3 transition-transform duration-200 ${openMenu === item.path ? 'rotate-180' : ''}`}
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth={3}
                                        aria-hidden="true"
                                    >
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                {openMenu === item.path && (
                                    <div className="absolute left-1/2 -translate-x-1/2 top-full pt-3 z-50">
                                        <ul className="min-w-44 bg-black/90 backdrop-blur-md border border-white/30 rounded-xl shadow-2xl py-2 list-none m-0">
                                            {item.links.map((link) => (
                                                <li key={link.id}>
                                                    <Link
                                                        to={link.href}
                                                        onClick={(e) => {
                                                            handleAnchorClick(e, link.href);
                                                            setOpenMenu(null);
                                                        }}
                                                        // The section in view is marked by a bar and weight as well
                                                        // as colour, and exposed to assistive tech (WCAG 1.4.1).
                                                        aria-current={location.pathname === item.path && activeSection === link.id ? 'location' : undefined}
                                                        className={`block px-5 py-2.5 text-sm transition-colors focus:outline-none focus-visible:bg-white/10 focus-visible:text-white focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white ${location.pathname === item.path && activeSection === link.id
                                                            ? 'text-white font-semibold shadow-[inset_3px_0_0_0_white]'
                                                            : 'text-zinc-300 hover:text-white hover:bg-white/5'
                                                            }`}
                                                    >
                                                        {link.name}
                                                    </Link>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                    <div className="flex items-center space-x-2 md:space-x-3 lg:space-x-4 group-data-[wrap]/navbar:ml-auto">
                        <a
                            href="https://join.slack.com/t/1111philo/shared_invite/zt-2gmnevnx3-qR6119iBjUFxS4BgP8wXzA"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block p-0.5 -my-0.5 rounded text-zinc-300 hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                            aria-label="Slack channel (opens in a new tab)"
                        >
                            <SlackIcon className="w-5 h-5" />
                        </a>
                        <a
                            href="https://github.com/1111philo/plato"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block p-0.5 -my-0.5 rounded text-zinc-300 hover:text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                            aria-label="GitHub repository (opens in a new tab)"
                        >
                            <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5" aria-hidden="true">
                                <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                            </svg>
                        </a>
                        <a
                            href="https://plato.courses"
                            className="hidden md:inline-block text-zinc-300 hover:text-white transition-colors text-sm font-medium"
                        >
                            Login
                        </a>
                        <Link
                            to="/#apply"
                            onClick={(e) => handleAnchorClick(e, '/#apply')}
                            className={`px-4 md:px-5 py-2 text-sm font-semibold rounded-full transition-all duration-300 ${activeSection === 'apply' ? 'bg-zinc-200 text-black scale-105' : 'bg-white text-black hover:bg-zinc-200'}`}
                        >
                            Sign Up
                        </Link>
                        <button
                            ref={menuButtonRef}
                            type="button"
                            onClick={() => setIsMobileMenuOpen((open) => !open)}
                            aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
                            aria-expanded={isMobileMenuOpen}
                            aria-controls={isMobileMenuOpen ? 'mobile-menu' : undefined}
                            className="md:hidden p-2 text-zinc-200 hover:text-white rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        >
                            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                                {isMobileMenuOpen ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                                )}
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Mobile menu */}
                <AnimatePresence>
                    {isMobileMenuOpen && (
                        <motion.div
                            id="mobile-menu"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            className="md:hidden overflow-hidden bg-black/95 backdrop-blur-md border-t border-white/30"
                        >
                            {/* The menu can be taller than a short or zoomed viewport and the
                                page behind it is scroll-locked, so the menu scrolls itself
                                (WCAG 1.4.10). */}
                            <div
                                className="container mx-auto px-4 py-4 space-y-6 overflow-y-auto overscroll-contain"
                                style={{ maxHeight: `calc(100dvh - ${navHeight ?? 72}px)` }}
                            >
                                {/* Nested lists give each section link its page as context:
                                    "Get in Touch" appears under both For Partners and For
                                    Universities (WCAG 1.3.1, 2.4.4). */}
                                <ul className="space-y-6 list-none m-0 p-0">
                                {primaryNav.map((item) => (
                                    <li key={item.path}>
                                        <Link
                                            to={item.path}
                                            onClick={() => setIsMobileMenuOpen(false)}
                                            className={`block text-base font-semibold mb-2 ${location.pathname === item.path ? 'text-white' : 'text-zinc-200'}`}
                                        >
                                            {item.name}
                                        </Link>
                                        <ul className="pl-3 border-l border-white/30 space-y-1 list-none m-0">
                                            {item.links.map((link) => (
                                                <li key={link.id}>
                                                <Link
                                                    to={link.href}
                                                    onClick={(e) => { handleAnchorClick(e, link.href, true); setIsMobileMenuOpen(false); }}
                                                    aria-current={location.pathname === item.path && activeSection === link.id ? 'location' : undefined}
                                                    className={`block py-2 text-sm transition-colors ${location.pathname === item.path && activeSection === link.id ? 'text-white font-semibold' : 'text-zinc-300 hover:text-white'}`}
                                                >
                                                    {link.name}
                                                </Link>
                                                </li>
                                            ))}
                                        </ul>
                                    </li>
                                ))}
                                </ul>
                                <a
                                    href="https://plato.courses"
                                    className="block pt-2 border-t border-white/30 text-sm font-medium text-zinc-200 hover:text-white"
                                >
                                    Login
                                </a>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </nav>

            {location.pathname !== '/graduation' && <AnnouncementBanner topOffset={navHeight} />}

            {/* tabIndex lets the skip link and route changes move focus here. */}
            <main id="main-content" ref={mainRef} tabIndex={-1} className="flex-grow focus:outline-none">
                {children}
            </main>

            <footer aria-label="Site footer" className="bg-black border-t border-white/30 py-12">
                <div className="container mx-auto px-6">
                    <div className="flex flex-col md:flex-row justify-between items-center">
                        <div className="mb-6 md:mb-0">
                            <div className="text-xl font-bold tracking-tight mb-2 uppercase">AI LEADERS</div>
                            <p className="text-zinc-300 text-sm">Harnessing the next generation of tech leaders.</p>
                        </div>
                        <div className="text-gray-300 text-sm">
                            Questions? Email <a href="mailto:help@ai-leaders.org" className="text-white underline underline-offset-2 hover:no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-sm">help@ai-leaders.org</a>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default Layout;
