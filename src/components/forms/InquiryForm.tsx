import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useGoogleReCaptcha } from 'react-google-recaptcha-v3';

// Shared by the /partners and /universities contact forms, which used to be two
// copies of the same component. Accessibility behaviour (WCAG 2.1 AA):
// - every field shows a visible "(required)" marker and has `required` (3.3.2);
// - on submit with problems, an error summary is announced (role="alert") and
//   focus moves to the first invalid field, whose message is linked with
//   aria-describedby (3.3.1, 4.1.3);
// - submission problems are shown inline instead of with alert() (3.3.1);
// - after a successful submit, focus moves to the "Thanks" heading so the
//   confirmation is announced and focus isn't lost (2.4.3, 4.1.3);
// - name/email/organization fields carry autocomplete tokens (1.3.5);
// - no looping animation on the submit button (2.2.2).

export interface InquiryField {
    id: string;
    label: string;
    type: 'text' | 'email' | 'textarea';
    autoComplete?: string;
    placeholder?: string;
    /** Spans both columns on wide screens. */
    wide?: boolean;
    missingMessage: string;
    invalidMessage?: string;
}

interface InquiryFormProps {
    heading: string;
    intro: string;
    fields: InquiryField[];
    submitLabel: string;
    recaptchaAction: string;
    successHeading: string;
    successMessage: string;
    onSubmit: (values: Record<string, string>) => Promise<unknown>;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LABEL_CLASS = 'text-xs font-black uppercase tracking-widest text-zinc-300';
const CONTROL_BASE = 'w-full border text-white focus:outline-none focus:ring-2 focus:ring-white/70 focus:border-white transition-all motion-reduce:transition-none';
const CONTROL_OK = 'border-zinc-500';
const CONTROL_ERROR = 'border-red-400 bg-red-500/5 ring-1 ring-red-400/60';

export const RequiredMark = () => (
    // `required` on the control already tells screen readers, so the visible
    // marker is hidden from them to avoid hearing "required" twice.
    <span className="ml-2 normal-case tracking-normal font-medium text-zinc-300" aria-hidden="true">(required)</span>
);

const FieldError: React.FC<{ id: string; message?: string }> = ({ id, message }) => {
    if (!message) return null;
    return (
        <p id={id} className="flex items-center gap-1.5 mt-2 text-sm text-red-300">
            <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            {message}
        </p>
    );
};

const SuccessPanel: React.FC<{ heading: string; message: string }> = ({ heading, message }) => {
    const headingRef = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        headingRef.current?.focus();
    }, []);
    return (
        <section id="connect" className="py-24 bg-zinc-950 min-h-[60vh] flex items-center justify-center">
            <div className="container mx-auto px-6 max-w-2xl text-center">
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-zinc-900/50 border border-green-500/30 p-12 rounded-2xl shadow-2xl backdrop-blur-sm"
                >
                    <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6" aria-hidden="true">
                        <svg className="w-10 h-10 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                    </div>
                    <h2 ref={headingRef} tabIndex={-1} className="text-3xl font-bold text-white mb-4 focus:outline-none">{heading}</h2>
                    <p className="text-gray-300 text-lg leading-relaxed">{message}</p>
                </motion.div>
            </div>
        </section>
    );
};

const InquiryForm: React.FC<InquiryFormProps> = ({
    heading, intro, fields, submitLabel, recaptchaAction, successHeading, successMessage, onSubmit,
}) => {
    const { executeRecaptcha } = useGoogleReCaptcha();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    // formError is for problems that aren't about a field (security check,
    // sending). The "Please fix…" summary is derived from the marked fields,
    // so its count stays true as they are fixed and it goes away with the last
    // one (WCAG 3.3.1).
    const [formError, setFormError] = useState('');
    const [showSummary, setShowSummary] = useState(false);
    const [values, setValues] = useState<Record<string, string>>(() =>
        Object.fromEntries(fields.map((f) => [f.id, ''])));

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { id, value } = e.target;
        setValues((prev) => ({ ...prev, [id]: value }));
        // A marked field is checked again as it is edited: its message goes
        // away only once the value is actually valid.
        const field = fields.find((f) => f.id === id);
        if (errors[id] && field) {
            const next = { ...errors };
            const message = fieldError(field, value);
            if (message) next[id] = message;
            else delete next[id];
            setErrors(next);
        }
    };

    const fieldError = (f: InquiryField, raw: string | undefined) => {
        const value = (raw || '').trim();
        if (!value) return f.missingMessage;
        if (f.type === 'email' && !EMAIL_RE.test(value)) return f.invalidMessage || 'Please enter a valid email address.';
        return undefined;
    };

    // Errors in on-screen order, so focus lands on the first one.
    const validate = () => {
        const next: Record<string, string> = {};
        fields.forEach((f) => {
            const message = fieldError(f, values[f.id]);
            if (message) next[f.id] = message;
        });
        return next;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;

        const newErrors = validate();
        setErrors(newErrors);
        const invalidIds = Object.keys(newErrors);
        if (invalidIds.length > 0) {
            setFormError('');
            setShowSummary(true);
            document.getElementById(invalidIds[0])?.focus();
            return;
        }

        setShowSummary(false);
        if (!executeRecaptcha) {
            setFormError("The security check hasn't loaded yet. Please wait a moment and try again. If it keeps happening, email help@ai-leaders.org.");
            return;
        }

        setFormError('');
        setIsSubmitting(true);
        try {
            const token = await executeRecaptcha(recaptchaAction);
            const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
            if (!token && !isLocalhost) {
                setFormError('Security verification failed. Please try again.');
                return;
            }
            const trimmed = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]));
            await onSubmit(trimmed);
            setSubmitted(true);
        } catch (error) {
            console.error(error);
            setFormError("Something went wrong and your message wasn't sent. Please try again, or email help@ai-leaders.org.");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (submitted) return <SuccessPanel heading={successHeading} message={successMessage} />;

    const errorCount = Object.keys(errors).length;
    const banner = showSummary && errorCount > 0
        ? (errorCount === 1 ? 'Please fix the field marked below.' : `Please fix the ${errorCount} fields marked below.`)
        : formError;

    const renderField = (f: InquiryField) => {
        const error = errors[f.id];
        const errorId = `${f.id}-error`;
        const common = {
            id: f.id,
            name: f.id,
            value: values[f.id],
            onChange: handleChange,
            required: true,
            autoComplete: f.autoComplete,
            placeholder: f.placeholder,
            'aria-invalid': error ? true : undefined,
            'aria-describedby': error ? errorId : undefined,
        };
        return (
            <div key={f.id} className={`space-y-3 ${f.wide ? 'md:col-span-2' : ''}`}>
                <label htmlFor={f.id} className={LABEL_CLASS}>{f.label}<RequiredMark /></label>
                {f.type === 'textarea' ? (
                    <textarea
                        rows={5}
                        {...common}
                        className={`${CONTROL_BASE} ${error ? CONTROL_ERROR : CONTROL_OK} bg-zinc-950 rounded-2xl px-6 py-5 text-sm leading-relaxed`}
                    />
                ) : (
                    <input
                        type={f.type}
                        {...common}
                        className={`${CONTROL_BASE} ${error ? CONTROL_ERROR : CONTROL_OK} bg-zinc-900 rounded-xl px-5 py-4 font-medium`}
                    />
                )}
                <FieldError id={errorId} message={error} />
            </div>
        );
    };

    return (
        <section id="connect" className="py-24 bg-zinc-950">
            <div className="container mx-auto px-6 max-w-2xl">
                <div className="text-center mb-16">
                    <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-6">{heading}</h2>
                    <p className="text-gray-300 max-w-2xl mx-auto text-lg leading-relaxed">{intro}</p>
                </div>

                <form onSubmit={handleSubmit} noValidate className="bg-black border border-white/30 p-6 sm:p-10 rounded-3xl shadow-2xl relative overflow-hidden">
                    {banner && (
                        <div className="mb-8 rounded-xl border border-red-400/40 bg-red-500/10 p-4 text-red-200" role="alert">
                            {banner}
                        </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
                        {fields.map(renderField)}
                    </div>

                    <div className="space-y-4 mb-4">
                        <p className="text-xs text-zinc-300 font-mono px-2">
                            This site is protected by reCAPTCHA and the Google{' '}
                            <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Privacy Policy<span className="sr-only"> (opens in a new tab)</span></a>{' '}
                            and{' '}
                            <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">Terms of Service<span className="sr-only"> (opens in a new tab)</span></a>{' '}
                            apply.
                        </p>
                        {!import.meta.env.VITE_RECAPTCHA_SITE_KEY && (
                            <div className="p-4 bg-red-900/20 border border-red-500/30 rounded-xl text-center">
                                <p className="text-red-300 text-sm font-bold mb-1">Configuration Error</p>
                                <p className="text-gray-300 text-sm leading-relaxed">
                                    ReCAPTCHA Site Key is missing. Check your <code className="text-white">.env</code> file.
                                </p>
                            </div>
                        )}
                    </div>

                    {/* aria-disabled, not disabled: disabling the focused button
                        would drop focus to the page if sending fails. */}
                    <button
                        type="submit"
                        aria-disabled={isSubmitting || undefined}
                        className="group relative w-full font-black py-5 rounded-2xl border border-white/30 mt-4 text-xs tracking-[0.2em] uppercase overflow-hidden aria-disabled:opacity-70 aria-disabled:cursor-wait flex items-center justify-center transition-colors duration-300 cursor-pointer hover:bg-white hover:text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                    >
                        {/* Static glow: it used to pulse forever (WCAG 2.2.2). */}
                        <span aria-hidden="true" className="absolute inset-0 z-0 block bg-blue-500/10 rounded-2xl blur-lg" />
                        <span className="relative z-10 flex items-center justify-center gap-3">
                            {isSubmitting ? (
                                <>
                                    <svg className="animate-spin motion-reduce:animate-none h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Sending...
                                </>
                            ) : (
                                <>
                                    {submitLabel}
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                    </svg>
                                </>
                            )}
                        </span>
                    </button>
                </form>
            </div>
        </section>
    );
};

export default InquiryForm;
