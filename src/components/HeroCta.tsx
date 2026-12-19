import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

// The animated "glow" call to action used on the Home, Partners and
// Universities heroes (previously three copies).
//
// WCAG 2.2.2 (Pause, Stop, Hide): the glow, gradient and shimmer used to loop
// forever with no way to stop them. They now play once and finish within five
// seconds, and don't play at all when the user has asked for reduced motion.
const PLAY_SECONDS = 4.5;

interface HeroCtaProps {
    children: React.ReactNode;
    /** Renders a link to this href. */
    href?: string;
    /** Click handler (for a link, call preventDefault to handle it in-page). */
    onClick?: (e: React.MouseEvent<HTMLElement>) => void;
}

// The focus indicator is an outline, not a box-shadow ring: the press
// animation writes an inline box-shadow that would hide a ring (WCAG 2.4.7).
const CLASSES = 'group relative w-full sm:w-auto px-10 py-5 font-black rounded-2xl border-t border-white/20 shadow-2xl overflow-hidden flex items-center justify-center cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-white focus-visible:outline-offset-4';

const pressVariants = {
    initial: { y: 0, opacity: 1, boxShadow: '0 4px 0 0 #1e1b4b' },
    hover: { scale: 1 },
    tap: { y: 4, boxShadow: '0 0 0 0 #1e1b4b', opacity: 0.9, transition: { duration: 0.05 } },
};

const HeroCta: React.FC<HeroCtaProps> = ({ children, href, onClick }) => {
    const reduce = useReducedMotion();
    const once = { duration: PLAY_SECONDS, ease: 'linear' as const };

    const layers = (
        <>
            {/* 1. Multi-color glow (behind) */}
            <motion.div
                aria-hidden="true"
                className="absolute -inset-4 z-0 rounded-3xl blur-2xl opacity-40 pointer-events-none"
                style={{ background: 'radial-gradient(circle, rgba(59, 130, 246, 0.3) 0%, transparent 70%)' }}
                animate={reduce ? undefined : {
                    background: [
                        'radial-gradient(circle, rgba(59, 130, 246, 0.3) 0%, transparent 70%)',
                        'radial-gradient(circle, rgba(168, 85, 247, 0.3) 0%, transparent 70%)',
                        'radial-gradient(circle, rgba(6, 182, 212, 0.3) 0%, transparent 70%)',
                        'radial-gradient(circle, rgba(59, 130, 246, 0.3) 0%, transparent 70%)',
                    ],
                }}
                transition={once}
            />

            {/* 2. Gradient base */}
            <motion.div
                aria-hidden="true"
                className="absolute -inset-[100%] z-0 bg-[linear-gradient(45deg,#1e40af,#3730a3,#6b21a8,#3730a3,#1e40af)]"
                style={{ backgroundSize: '400% 400%', backgroundPosition: '0% 50%' }}
                animate={reduce ? undefined : { backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'] }}
                transition={once}
            />

            {/* 3. Surface shimmer: one sweep, then gone */}
            {!reduce && (
                <motion.div
                    aria-hidden="true"
                    className="absolute inset-0 z-1 w-[200%] h-full bg-gradient-to-r from-transparent via-white/10 to-transparent"
                    initial={{ x: '-100%' }}
                    animate={{ x: '100%' }}
                    transition={once}
                />
            )}

            {/* 4. Top polish */}
            <div aria-hidden="true" className="absolute inset-0 z-2 bg-gradient-to-b from-white/5 to-transparent h-1/2 pointer-events-none" />

            {/* 5. Text */}
            <span className="relative z-10 text-white uppercase text-xs tracking-[0.3em] flex items-center gap-3 drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                {children}
                <motion.svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    variants={{ initial: { x: 0 }, hover: { x: reduce ? 0 : 5 } }}
                    transition={{ type: 'spring', stiffness: 400, damping: 10 }}
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </motion.svg>
            </span>
        </>
    );

    const shared = {
        initial: 'initial',
        whileHover: 'hover',
        whileTap: 'tap',
        variants: pressVariants,
        className: CLASSES,
    };

    return href ? (
        <motion.a href={href} onClick={onClick} {...shared}>{layers}</motion.a>
    ) : (
        <motion.button type="button" onClick={onClick} {...shared}>{layers}</motion.button>
    );
};

export default HeroCta;
