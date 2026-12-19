
import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import { chatWithLesson } from '../services/ai';
import { scrollBehavior } from '../lib/motion';

// A heading in a reply would land in the page outline under "AI Tutor" (often
// as a second h1), so reply headings are shown as bold paragraphs instead
// (WCAG 1.3.1, 2.4.6). Links open in a new tab, which is announced.
const Heading: Components['h1'] = ({ children }) => <p><strong>{children}</strong></p>;
const MARKDOWN_COMPONENTS: Components = {
    h1: Heading, h2: Heading, h3: Heading, h4: Heading, h5: Heading, h6: Heading,
    a: ({ href, children }) => (
        <a href={href} target="_blank" rel="noopener noreferrer">
            {children}<span className="sr-only"> (opens in a new tab)</span>
        </a>
    ),
};

interface LessonChatProps {
    lessonContext: string;
    lessonTitle: string;
    masteryCriteria: string;
}

const LessonChat: React.FC<LessonChatProps> = ({ lessonContext, lessonTitle, masteryCriteria }) => {
    const [messages, setMessages] = useState<{ role: 'user' | 'model'; content: string }[]>([
        { role: 'model', content: `Hi! I'm your AI tutor for "${lessonTitle}". Ask me anything about this lesson!` }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const logRef = useRef<HTMLDivElement>(null);

    // Keep the newest message in view by scrolling the conversation box only.
    // (This used to call scrollIntoView on the last message, which also scrolls
    // the window: every lesson page jumped down past its heading on load.)
    useEffect(() => {
        const log = logRef.current;
        if (!log || messages.length <= 1) return;
        log.scrollTo({ top: log.scrollHeight, behavior: scrollBehavior() });
    }, [messages]);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMsg = input.trim();
        setInput('');
        setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
        setIsLoading(true);

        try {
            // Keep only user/model exchanges (not the greeting) as API history.
            const history = messages.slice(1);
            const response = await chatWithLesson(lessonContext, masteryCriteria, history, userMsg);

            setMessages(prev => [...prev, { role: 'model', content: response }]);
        } catch {
            setMessages(prev => [...prev, { role: 'model', content: "Sorry, I encountered an error. Please try again." }]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <section aria-labelledby="ai-tutor-heading" className="bg-zinc-900 border border-white/30 rounded-lg flex flex-col h-[min(600px,calc(100vh-8rem))] min-h-80 shadow-xl">
            <div className="p-4 border-b border-white/30 font-bold bg-zinc-800 rounded-t-lg flex justify-between items-center">
                <h2 id="ai-tutor-heading" className="text-base font-bold">AI Tutor</h2>
                <span className={`text-xs text-blue-300 motion-reduce:animate-none ${isLoading ? 'animate-pulse' : ''}`} role="status">
                    {isLoading ? 'Thinking…' : ''}
                </span>
            </div>

            {/* role="log" announces new messages politely. tabIndex lets keyboard
                users scroll back through a long conversation. */}
            <div
                ref={logRef}
                className="flex-1 overflow-y-auto p-4 space-y-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
                role="log"
                aria-label="Conversation with AI tutor"
                tabIndex={0}
            >
                {messages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] rounded-lg p-3 text-sm leading-relaxed ${msg.role === 'user'
                            ? 'bg-blue-700 text-white'
                            : 'bg-zinc-800 text-zinc-300 border border-white/30'
                            }`}>
                            <span className="sr-only">{msg.role === 'user' ? 'You: ' : 'Tutor: '}</span>
                            {/* Tutor replies are markdown: render it, so screen readers
                                don't read out literal asterisks and hashes. */}
                            {msg.role === 'user' ? msg.content : (
                                // No decorative backticks around inline code: they are read out.
                                <div className="prose prose-sm prose-invert max-w-none text-zinc-300 prose-code:before:content-none prose-code:after:content-none [&>:first-child]:mt-0 [&>:last-child]:mb-0">
                                    <ReactMarkdown components={MARKDOWN_COMPONENTS}>{msg.content}</ReactMarkdown>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            <form onSubmit={handleSend} className="p-4 border-t border-white/30 bg-zinc-900 rounded-b-lg">
                {/* A visible label: the placeholder disappears as soon as you type (WCAG 3.3.2). */}
                <label htmlFor="tutor-question" className="block text-sm text-zinc-300 mb-2">
                    Ask the AI tutor a question
                </label>
                <div className="flex gap-2">
                    <input
                        id="tutor-question"
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Ask a question..."
                        className="flex-1 min-w-0 bg-black border border-zinc-500 rounded p-2 text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:border-white"
                    />
                    {/* Not disabled while the tutor replies: disabling the focused
                        field or button would drop keyboard focus after every
                        question. handleSend ignores sends while busy. */}
                    <button
                        type="submit"
                        aria-disabled={isLoading || undefined}
                        className="bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 rounded transition-colors aria-disabled:opacity-50 aria-disabled:cursor-not-allowed font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
                    >
                        Send
                    </button>
                </div>
            </form>
        </section>
    );
};

export default LessonChat;
