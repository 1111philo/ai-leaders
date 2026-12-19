import React, { useState, useEffect, useRef } from 'react';

// Registration goes straight into the plato wait list. No API key: a key in a
// static site is public, so this relies on the list being open in plato admin
// (Users → Wait List). The questions come from plato, so fields added there
// show up here without a deploy.
const PLATO_URL = 'https://plato.courses';

type UserField = {
    id: string;
    label: string;
    type: 'text' | 'textarea' | 'dropdown' | 'link' | 'phone';
    required: boolean;
    options?: string[];
};

type Status = 'loading' | 'open' | 'closed' | 'unavailable' | 'done';

type FormValues = { name: string; email: string; group: string; fieldValues: Record<string, string> };

// These mirror plato's own checks (server/src/lib/waitlist.js and
// user-fields.js), so people see the problem here instead of a generic
// rejection after submitting.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9 ().-]+$/;
const MAX_LENGTH: Record<UserField['type'], number> = { text: 200, textarea: 2000, dropdown: 200, link: 2000, phone: 30 };

// A field plato stores as plain text but labels "Phone" is still checked as a
// phone number. Once its type is Phone in plato admin, the label match is moot.
const isPhoneField = (f: UserField) => f.type === 'phone' || /phone/i.test(f.label);

const isValidPhone = (value: string) => {
    const digits = value.replace(/\D/g, '').length;
    return PHONE_RE.test(value) && digits >= 7 && digits <= 15;
};

const isValidLink = (value: string) => {
    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
        return false;
    }
};

const fieldInputId = (f: UserField) => `waitlist-${f.id}`;

// WCAG 1.3.5 (Identify Input Purpose): plato defines these questions, so map
// the common ones to autocomplete tokens by type and label. Links (portfolio,
// LinkedIn, GitHub) are the person's URLs.
const autoCompleteFor = (f: UserField): string | undefined => {
    if (isPhoneField(f)) return 'tel';
    if (f.type === 'link') return /\b(company|employer|organi[sz]ation)\b/i.test(f.label) ? undefined : 'url';
    if (f.type !== 'text') return undefined;
    if (/\b(job title|title|position|role)\b/i.test(f.label)) return 'organization-title';
    if (/\b(employer|company|organi[sz]ation)\b/i.test(f.label)) return 'organization';
    return undefined;
};

const LABEL_CLASS = 'text-xs font-black uppercase tracking-widest text-zinc-300';
const INPUT_CLASS = 'w-full bg-zinc-900 border border-zinc-500 rounded-xl px-5 py-4 text-white focus:outline-none focus:ring-2 focus:ring-white/70 focus:border-white transition-all motion-reduce:transition-none font-medium aria-[invalid=true]:border-red-400';

const ChevronIcon = () => (
    <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-300">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
    </div>
);

const RequiredMark = () => (
    // aria-required already announces it, so screen readers skip the visible mark.
    <span className="ml-2 normal-case tracking-normal font-medium text-zinc-300" aria-hidden="true">(required)</span>
);

const FieldError: React.FC<{ id: string; message?: string }> = ({ id, message }) =>
    message ? <p id={`${id}-error`} className="text-sm text-red-300">{message}</p> : null;

const WaitlistForm: React.FC = () => {
    const [status, setStatus] = useState<Status>('loading');
    const [groups, setGroups] = useState<string[]>([]);
    const [userFields, setUserFields] = useState<UserField[]>([]);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [group, setGroup] = useState('');
    const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
    const [website, setWebsite] = useState(''); // honeypot, see below
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({}); // keyed by input id
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const doneRef = useRef<HTMLParagraphElement>(null);

    // The form (and the button that had focus) is replaced by the confirmation.
    // Move focus to the confirmation so it is announced and focus isn't lost.
    useEffect(() => {
        if (status === 'done') doneRef.current?.focus();
    }, [status]);

    useEffect(() => {
        const getJson = (path: string) =>
            fetch(`${PLATO_URL}${path}`).then(r => {
                if (!r.ok) throw new Error(`${path} returned ${r.status}`);
                return r.json();
            });

        Promise.all([getJson('/v1/waitlist'), getJson('/v1/groups'), getJson('/v1/user-fields')])
            .then(([waitlist, groupData, fieldData]) => {
                setGroups(groupData.userGroups || []);
                setUserFields(fieldData.userFields || []);
                setStatus(waitlist.open ? 'open' : 'closed');
            })
            .catch(() => setStatus('unavailable'));
    }, []);

    // The "Please fix…" summary is derived from the marked fields (see
    // `banner` below), so its count stays true as they are fixed and it goes
    // away with the last one (WCAG 3.3.1). `error` holds other problems.
    const [showSummary, setShowSummary] = useState(false);

    // A marked field is checked again as it is edited: its message goes away
    // only once the value is actually valid. `patch` holds the new value,
    // which isn't in state yet.
    const recheckField = (id: string, patch: Partial<FormValues>) => {
        if (!fieldErrors[id]) return;
        const message = validate({ name, email, group, fieldValues, ...patch })[id];
        const next = { ...fieldErrors };
        if (message) next[id] = message;
        else delete next[id];
        setFieldErrors(next);
    };

    // Errors in on-screen order, so focus lands on the first one.
    const validate = (v: FormValues = { name, email, group, fieldValues }): Record<string, string> => {
        const errors: Record<string, string> = {};
        if (!v.name.trim()) errors['waitlist-name'] = 'Please enter your name.';
        if (!v.email.trim()) errors['waitlist-email'] = 'Please enter your email address.';
        else if (!EMAIL_RE.test(v.email.trim())) errors['waitlist-email'] = 'Please enter a valid email address, like name@example.com.';
        if (groups.length > 0 && !v.group) errors['waitlist-group'] = 'Please select your affiliation.';

        userFields.forEach(f => {
            const id = fieldInputId(f);
            const value = (v.fieldValues[f.id] || '').trim();
            if (!value) {
                if (f.required) errors[id] = f.type === 'dropdown' ? `Please select your ${f.label.toLowerCase()}.` : `Please enter your ${f.label.toLowerCase()}.`;
            } else if (value.length > MAX_LENGTH[f.type]) {
                errors[id] = `${f.label} must be ${MAX_LENGTH[f.type]} characters or fewer.`;
            } else if (isPhoneField(f) && !isValidPhone(value)) {
                errors[id] = 'Please enter a valid phone number, like (312) 555-0123.';
            } else if (f.type === 'link' && !isValidLink(value)) {
                errors[id] = 'Please enter a full link starting with https://.';
            }
        });
        return errors;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (submitting) return;

        const errors = validate();
        setFieldErrors(errors);
        const invalidIds = Object.keys(errors);
        if (invalidIds.length) {
            setError('');
            setShowSummary(true);
            document.getElementById(invalidIds[0])?.focus();
            return;
        }

        setSubmitting(true);
        setError('');
        setShowSummary(false);
        try {
            const customFields: Record<string, string> = {};
            Object.entries(fieldValues).forEach(([id, value]) => {
                if (value.trim()) customFields[id] = value.trim();
            });
            const res = await fetch(`${PLATO_URL}/v1/waitlist`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: name.trim(),
                    email: email.trim(),
                    userGroup: group || undefined,
                    customFields: Object.keys(customFields).length ? customFields : undefined,
                    website: website || undefined,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Registration failed. Please try again.');
            setStatus('done');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    // Shared accessibility wiring: marks the control invalid and points it at
    // its error message so screen readers read the message with the field.
    const errorCount = Object.keys(fieldErrors).length;
    const banner = showSummary && errorCount > 0
        ? (errorCount === 1 ? 'Please fix the field marked below.' : `Please fix the ${errorCount} fields marked below.`)
        : error;

    const errorProps = (id: string) => ({
        'aria-invalid': fieldErrors[id] ? true : undefined,
        'aria-describedby': fieldErrors[id] ? `${id}-error` : undefined,
    });

    const renderField = (f: UserField) => {
        const id = fieldInputId(f);
        const common = {
            id,
            value: fieldValues[f.id] || '',
            'aria-required': f.required || undefined,
            ...errorProps(id),
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
                setFieldValues(prev => ({ ...prev, [f.id]: e.target.value }));
                recheckField(id, { fieldValues: { ...fieldValues, [f.id]: e.target.value } });
            },
        };

        let control: React.ReactNode;
        if (f.type === 'textarea') {
            control = <textarea rows={3} className={`${INPUT_CLASS} resize-y`} {...common} />;
        } else if (f.type === 'dropdown') {
            control = (
                <div className="relative">
                    <select className={`${INPUT_CLASS} appearance-none cursor-pointer pr-12`} {...common}>
                        <option value="">Select...</option>
                        {(f.options || []).map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                    <ChevronIcon />
                </div>
            );
        } else if (isPhoneField(f)) {
            control = <input type="tel" autoComplete="tel" className={INPUT_CLASS} {...common} />;
        } else if (f.type === 'link') {
            control = <input type="url" inputMode="url" autoComplete={autoCompleteFor(f)} placeholder="https://" className={INPUT_CLASS} {...common} />;
        } else {
            control = <input type="text" autoComplete={autoCompleteFor(f)} className={INPUT_CLASS} {...common} />;
        }

        return (
            <div key={f.id} className="space-y-3">
                <label htmlFor={id} className={LABEL_CLASS}>
                    {f.label}
                    {f.required && <RequiredMark />}
                </label>
                {control}
                <FieldError id={id} message={fieldErrors[id]} />
            </div>
        );
    };

    let body: React.ReactNode;
    if (status === 'loading') {
        body = <p className="text-center text-zinc-300" role="status">Loading registration...</p>;
    } else if (status === 'done') {
        body = (
            <p ref={doneRef} tabIndex={-1} className="text-center text-lg text-white focus:outline-none" role="status">
                You're on the Cohort 2 Waitlist. We'll send you a weekly update until we're able to invite you into the Cohort.
            </p>
        );
    } else if (status === 'closed') {
        body = <p className="text-center text-lg text-zinc-300">Registration is closed right now. Please check back soon.</p>;
    } else if (status === 'unavailable') {
        body = <p className="text-center text-lg text-zinc-300">Registration couldn't load. Please refresh the page or try again later.</p>;
    } else {
        body = (
            <form onSubmit={handleSubmit} noValidate>
                {banner && (
                    <div className="mb-8 rounded-xl border border-red-400/40 bg-red-500/10 p-4 text-red-200" role="alert">
                        {banner}
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                    <div className="space-y-3">
                        <label htmlFor="waitlist-name" className={LABEL_CLASS}>Name<RequiredMark /></label>
                        <input id="waitlist-name" type="text" autoComplete="name" maxLength={200} aria-required="true"
                            {...errorProps('waitlist-name')}
                            value={name} onChange={e => { setName(e.target.value); recheckField('waitlist-name', { name: e.target.value }); }} className={INPUT_CLASS} />
                        <FieldError id="waitlist-name" message={fieldErrors['waitlist-name']} />
                    </div>
                    <div className="space-y-3">
                        <label htmlFor="waitlist-email" className={LABEL_CLASS}>Email Address<RequiredMark /></label>
                        <input id="waitlist-email" type="email" autoComplete="email" maxLength={200} aria-required="true"
                            {...errorProps('waitlist-email')}
                            value={email} onChange={e => { setEmail(e.target.value); recheckField('waitlist-email', { email: e.target.value }); }} className={INPUT_CLASS} />
                        <FieldError id="waitlist-email" message={fieldErrors['waitlist-email']} />
                    </div>
                </div>

                <div className="space-y-8 mb-10">
                    {groups.length > 0 && (
                        <div className="space-y-3">
                            <label htmlFor="waitlist-group" className={LABEL_CLASS}>Affiliation<RequiredMark /></label>
                            <div className="relative">
                                <select id="waitlist-group" aria-required="true" {...errorProps('waitlist-group')} value={group}
                                    onChange={e => { setGroup(e.target.value); recheckField('waitlist-group', { group: e.target.value }); }}
                                    className={`${INPUT_CLASS} appearance-none cursor-pointer pr-12`}>
                                    <option value="">Select your affiliation...</option>
                                    {groups.map(g => <option key={g} value={g}>{g}</option>)}
                                </select>
                                <ChevronIcon />
                            </div>
                            <FieldError id="waitlist-group" message={fieldErrors['waitlist-group']} />
                        </div>
                    )}
                    {userFields.map(renderField)}
                </div>

                {/* Honeypot: off-screen, hidden from assistive tech, and out of the tab
                    order, so only bots fill it. Plato silently drops those entries. */}
                <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                    <label htmlFor="waitlist-website">Website</label>
                    <input id="waitlist-website" type="text" name="website" tabIndex={-1} autoComplete="off"
                        value={website} onChange={e => setWebsite(e.target.value)} />
                </div>

                {/* aria-disabled, not disabled: a focused button that becomes
                    disabled drops focus to the page, so after an error the
                    user would lose their place. handleSubmit ignores repeats. */}
                <button
                    type="submit"
                    aria-disabled={submitting || undefined}
                    className="group relative w-full font-black py-5 rounded-2xl border border-white/30 mt-4 text-xs tracking-[0.2em] uppercase overflow-hidden flex items-center justify-center transition-colors duration-300 cursor-pointer hover:bg-white hover:text-black aria-disabled:cursor-wait aria-disabled:opacity-70 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                >
                    {/* A span, not a div: a div inside a button made VoiceOver
                        announce the control as a group. Static: it used to
                        pulse forever (WCAG 2.2.2). */}
                    <span
                        aria-hidden="true"
                        className="absolute inset-0 z-0 block bg-blue-500/10 rounded-2xl blur-lg"
                    />
                    <span className="relative z-10 flex items-center justify-center gap-3">
                        {submitting ? 'Registering...' : 'Register'}
                    </span>
                </button>
            </form>
        );
    }

    return (
        <section id="apply" className="py-24 bg-zinc-950">
            <div className="container mx-auto px-6 max-w-6xl">
                <div className="text-center mb-16">
                    <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-6">Join the Cohort 2 Waitlist</h2>
                    <p className="text-gray-300 max-w-2xl mx-auto text-lg leading-relaxed mb-10">
                        Cohort 2 launched 11/11/26 at 11:11 AM Central Time. You can still join the Waitlist for Cohort 2 by registering below and we'll send you a weekly update until we're able to invite you into the Cohort.
                    </p>
                </div>

                <div className="max-w-2xl mx-auto">
                    <div className="relative bg-black border border-white/30 p-10 rounded-3xl shadow-2xl overflow-hidden">
                        {body}
                    </div>
                </div>
            </div>
        </section>
    );
};

export default WaitlistForm;
