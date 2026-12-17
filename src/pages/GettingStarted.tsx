import React from 'react';
import { usePageTitle } from '../hooks/usePageTitle';

// Also the address for private Slack invites. Never add a public Slack
// invitation link here: the workspace is for accepted participants only.
const HELP_EMAIL = 'help@ai-leaders.org';
const ORIENTATION_URL = 'https://ai-leaders.org/orientation/';

const gradientText = 'bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent';
const linkClass = 'text-white font-medium underline decoration-indigo-400/70 underline-offset-4 hover:decoration-white break-words';

const Email: React.FC<{ address: string }> = ({ address }) => (
    <a href={`mailto:${address}`} className={linkClass}>
        {address}
    </a>
);

type Part = 'plato' | 'Slack' | 'Start here' | 'Slack + plato';

// Small label showing which half of the program a step belongs to.
const PartTag: React.FC<{ part: Part }> = ({ part }) => {
    const tone =
        part === 'Slack'
            ? 'border-purple-400/40 bg-purple-500/10 text-purple-200'
            : part === 'plato'
                ? 'border-indigo-400/40 bg-indigo-500/10 text-indigo-200'
                : 'border-white/30 bg-white/10 text-zinc-200';
    return (
        <span className={`inline-block px-2.5 py-0.5 rounded-full border text-xs font-medium tracking-wide ${tone}`}>
            {part}
        </span>
    );
};

interface StepCardProps {
    n: number;
    title: string;
    part: Part;
    children: React.ReactNode;
}

const StepCard: React.FC<StepCardProps> = ({ n, title, part, children }) => (
    <li className="relative flex flex-col rounded-2xl border border-white/30 bg-white/5 p-6 md:p-7 transition-colors hover:border-white/50">
        <div className="flex items-center justify-between gap-4 mb-4">
            <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-lg font-bold text-white shadow-lg shadow-purple-900/40"
            >
                {n}
            </span>
            <PartTag part={part} />
        </div>
        <h2 className="text-xl md:text-2xl font-bold tracking-tight text-white mb-3">
            <span className="sr-only">Step {n}: </span>
            {title}
        </h2>
        <div className="space-y-3 text-zinc-300 leading-relaxed">{children}</div>
    </li>
);

const bulletList = 'list-disc pl-5 space-y-2 marker:text-purple-400';

const GettingStarted: React.FC = () => {
    usePageTitle('Getting Started');
    return (
        <div className="bg-black text-white">
            <section className="pt-14 md:pt-20 pb-24">
                <div className="container mx-auto px-5 md:px-6 max-w-5xl">
                    <header className="text-center max-w-3xl mx-auto mb-12 md:mb-16">
                        <div className="inline-block mb-4 px-4 py-1.5 rounded-full border border-white/30 bg-white/10 backdrop-blur-sm">
                            <span className="text-sm font-medium tracking-wide text-zinc-200">6 steps</span>
                        </div>
                        <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-5">
                            AI Leaders - <span className={gradientText}>Getting Started</span>
                        </h1>
                        <p className="text-xl md:text-3xl text-zinc-300 leading-snug">
                            The AI Leaders micro-credential requires two equal parts:{' '}
                            <span className="font-semibold text-purple-200">Slack</span> and{' '}
                            <span className="font-semibold text-indigo-200">plato</span>.
                        </p>
                    </header>

                    <ol role="list" className="grid gap-5 md:gap-6 md:grid-cols-2 list-none m-0 p-0">
                        <StepCard n={1} title="Get your invite." part="Start here">
                            <p>
                                AI Leaders coursework is found at{' '}
                                <a href="https://plato.courses/login" className={linkClass}>plato.courses/login</a>. You will need an invitation link to create your account! Email <Email address={HELP_EMAIL} /> if you need a new link, and be sure to check junk/spam if you don&rsquo;t see it in your inbox.
                            </p>
                        </StepCard>

                        <StepCard n={2} title="Set up plato." part="plato">
                            <p>
                                Find the Plato invite email and create your account. All lessons live in Plato so bookmark it!
                            </p>
                        </StepCard>

                        <StepCard n={3} title="Start Foundations - 0 in plato." part="plato">
                            <p>
                                Click the lesson to begin. It explains the program and how to pick your PLC channel.
                            </p>
                            <p>
                                You can re-access the orientation info anytime at{' '}
                                <a href={ORIENTATION_URL} className={linkClass}>{ORIENTATION_URL}</a>
                            </p>
                        </StepCard>

                        <StepCard n={4} title="Join Slack." part="Slack">
                            <div className="rounded-xl border border-purple-400/40 bg-purple-500/10 p-4">
                                <p className="flex items-center gap-2 text-sm font-semibold text-purple-100 mb-1.5">
                                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4 shrink-0">
                                        <rect x="4" y="11" width="16" height="10" rx="2" />
                                        <path d="M8 11V7a4 4 0 0 1 8 0v4" strokeLinecap="round" />
                                    </svg>
                                    Private invite
                                </p>
                                <p className="text-zinc-200">
                                    If you have been accepted to the program, email <Email address={HELP_EMAIL} /> and ask for a private invite to the AI Leaders Slack workspace. Be sure to check junk/spam.
                                </p>
                            </div>
                            <ul className={bulletList}>
                                <li><b className="text-white">New to Slack?</b> Open the invitation, then click Continue with Email (or Continue with Google).</li>
                                <li><b className="text-white">Already use Slack?</b> Open the invitation and sign in. Slack will ask you to add the AI Leaders workspace. Click Join. You&rsquo;ll see it in your sidebar with your other workspaces.</li>
                            </ul>
                            <p>Bookmark the AI Leaders workspace so you can return easily.</p>
                        </StepCard>

                        <StepCard n={5} title="Add the channels." part="Slack">
                            <p>
                                In Slack, click the + (or &ldquo;Browse channels&rdquo;) and search for each one, then click Join:
                            </p>
                            <ul role="list" className="flex flex-wrap gap-2 list-none m-0 p-0">
                                <li className="px-3 py-1.5 rounded-lg border border-white/30 bg-black/40 font-mono text-sm text-white break-all">#ai-leaders</li>
                                <li className="px-3 py-1.5 rounded-lg border border-white/30 bg-black/40 font-mono text-sm text-white break-all">#ai-leaders-official-announcements</li>
                                <li className="px-3 py-1.5 rounded-lg border border-dashed border-white/40 text-sm text-zinc-200">Your PLC channel (you&rsquo;ll choose it in orientation)</li>
                            </ul>
                        </StepCard>

                        <StepCard n={6} title="Get going." part="Slack + plato">
                            <ul role="list" className="grid grid-cols-1 sm:grid-cols-2 gap-3 list-none m-0 p-0">
                                <li className="rounded-xl border border-indigo-400/40 bg-indigo-500/10 p-4">
                                    <span aria-hidden="true" className={`block text-3xl font-bold mb-1 ${gradientText}`}>3 - 4</span>
                                    <span className="text-zinc-200">Aim for 3 - 4 plato lessons per week, a suggested pace for steady progress.</span>
                                </li>
                                <li className="rounded-xl border border-purple-400/40 bg-purple-500/10 p-4">
                                    <span aria-hidden="true" className={`block text-3xl font-bold mb-1 ${gradientText}`}>3 - 4</span>
                                    <span className="text-zinc-200">Post in Slack 3 - 4 times per week. Be active!</span>
                                </li>
                            </ul>
                        </StepCard>
                    </ol>

                    <div className="mt-10 md:mt-12 rounded-2xl border border-white/30 bg-white/5 p-6 md:p-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6 text-center">
                        <p className="text-lg md:text-xl font-bold text-white m-0">Questions?</p>
                        <a
                            href={`mailto:${HELP_EMAIL}`}
                            className="inline-flex items-center px-5 py-2.5 rounded-full bg-white text-black font-semibold hover:bg-zinc-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                        >
                            Email {HELP_EMAIL}
                        </a>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default GettingStarted;
