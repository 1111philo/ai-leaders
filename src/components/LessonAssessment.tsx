
import React, { useEffect, useRef, useState } from 'react';
import { assessLessonWork } from '../services/ai';
import { syncToGoogleSheet } from '../services/googleSheets';

interface LessonAssessmentProps {
    lessonTitle: string;
    lessonId: string;
    masteryCriteria: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FOCUS_RING = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900';

// Inline messages replace the browser alert()/prompt() pop-ups this widget
// used to rely on: those interrupt screen readers, can't be styled for
// contrast, and lose the user's place (WCAG 3.3.1, 3.3.2, 4.1.3).
const LessonAssessment: React.FC<LessonAssessmentProps> = ({ lessonTitle, lessonId, masteryCriteria }) => {
    const [submission, setSubmission] = useState('');
    const [submissionError, setSubmissionError] = useState('');
    const [assessError, setAssessError] = useState('');
    const [isAssessing, setIsAssessing] = useState(false);
    const [result, setResult] = useState<{ score: number; passed: boolean; feedback: string } | null>(null);
    const [email, setEmail] = useState('');
    const [emailError, setEmailError] = useState('');
    const [submitError, setSubmitError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);

    const submissionRef = useRef<HTMLTextAreaElement>(null);
    const emailRef = useRef<HTMLInputElement>(null);
    const doneHeadingRef = useRef<HTMLHeadingElement>(null);

    // The form is replaced by a confirmation: move focus to it so keyboard and
    // screen reader users aren't left on an element that no longer exists.
    useEffect(() => {
        if (isSubmitted) doneHeadingRef.current?.focus();
    }, [isSubmitted]);

    const handleAssess = async () => {
        if (isAssessing) return;
        if (!submission.trim()) {
            setSubmissionError('Please type or paste your work before asking for an assessment.');
            submissionRef.current?.focus();
            return;
        }
        setSubmissionError('');
        setAssessError('');
        setIsAssessing(true);
        setResult(null);

        try {
            const assessment = await assessLessonWork(lessonTitle, masteryCriteria, submission);
            setResult(assessment);
        } catch (error) {
            console.error(error);
            setAssessError('The assessment could not be completed. Please try again.');
        } finally {
            setIsAssessing(false);
        }
    };

    const handleFinalSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!result || !result.passed || isSubmitting) return;

        const value = email.trim();
        if (!value || !EMAIL_RE.test(value)) {
            setEmailError(value ? 'Please enter a valid email address, like name@example.com.' : 'Please enter your email address so we can save your progress.');
            emailRef.current?.focus();
            return;
        }
        setEmailError('');
        setSubmitError('');
        setIsSubmitting(true);

        try {
            await syncToGoogleSheet({
                email: value,
                lessonId: lessonId,
                lessonTitle: lessonTitle,
                submissionContent: submission,
                aiScore: result.score.toString(),
                aiFeedback: result.feedback
            });
            setIsSubmitted(true);
        } catch (error) {
            console.error(error);
            setSubmitError('Your work could not be saved. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isSubmitted) {
        return (
            <div className="bg-green-900/30 border border-green-500/50 p-6 rounded-lg mt-8 text-center">
                <h2 ref={doneHeadingRef} tabIndex={-1} className="text-2xl font-bold text-green-300 mb-2 focus:outline-none">Lesson Completed!</h2>
                <p className="text-green-100">Your work has been recorded.</p>
            </div>
        );
    }

    return (
        <section aria-labelledby="assessment-heading" className="bg-zinc-900 border border-white/30 p-6 rounded-lg mt-12">
            <h2 id="assessment-heading" className="text-2xl font-bold mb-4">Assessment Project</h2>

            <label htmlFor="assessment-submission" className="block text-sm font-semibold text-zinc-200 mb-2">Your work</label>
            <textarea
                id="assessment-submission"
                ref={submissionRef}
                className="w-full bg-black border border-zinc-500 rounded p-4 text-white min-h-[150px] mb-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:border-white aria-[invalid=true]:border-red-400"
                placeholder="Type your response or paste your work here..."
                value={submission}
                onChange={(e) => { setSubmission(e.target.value); if (submissionError) setSubmissionError(''); }}
                readOnly={isAssessing}
                aria-invalid={submissionError ? true : undefined}
                aria-describedby={submissionError ? 'assessment-submission-error' : undefined}
            />
            {submissionError && <p id="assessment-submission-error" className="text-sm text-red-300 mb-2">{submissionError}</p>}

            <div className="flex flex-wrap gap-4 items-center mt-2">
                <button
                    type="button"
                    onClick={handleAssess}
                    aria-disabled={isAssessing || undefined}
                    className={`bg-purple-700 hover:bg-purple-800 text-white px-6 py-2 rounded font-semibold transition-colors aria-disabled:opacity-50 ${FOCUS_RING}`}
                >
                    {isAssessing ? 'Analyzing...' : 'Assess My Work'}
                </button>

                <div className="flex-1" role="status">
                    {result && (
                        result.passed ? (
                            <span className="text-green-300 font-bold">Passed ({result.score}/100)<span className="sr-only">. Read the feedback below, then enter your email to record your work.</span></span>
                        ) : (
                            <span className="text-red-300 font-bold">Try Again ({result.score}/100)</span>
                        )
                    )}
                </div>
            </div>

            {assessError && <p role="alert" className="mt-4 text-sm text-red-200 rounded border border-red-400/40 bg-red-500/10 p-3">{assessError}</p>}

            {result && (
                <div className={`mt-4 p-4 rounded border ${result.passed ? 'bg-green-900/20 border-green-500/30' : 'bg-red-900/20 border-red-500/30'}`}>
                    <h3 className="font-bold mb-2">AI Feedback</h3>
                    <p className="text-sm">{result.feedback}</p>

                    {result.passed && (
                        <form onSubmit={handleFinalSubmit} noValidate className="mt-4 pt-4 border-t border-white/30">
                            <p className="mb-4 text-sm text-zinc-300">Great job! Enter your email and submit your work to mark this lesson as complete.</p>
                            <label htmlFor="assessment-email" className="block text-sm font-semibold text-zinc-200 mb-2">
                                Email address <span className="font-normal text-zinc-300">(required)</span>
                            </label>
                            <input
                                id="assessment-email"
                                ref={emailRef}
                                type="email"
                                autoComplete="email"
                                required
                                value={email}
                                onChange={(e) => { setEmail(e.target.value); if (emailError) setEmailError(''); }}
                                aria-invalid={emailError ? true : undefined}
                                aria-describedby={emailError ? 'assessment-email-error' : undefined}
                                className="w-full md:w-96 bg-black border border-zinc-500 rounded p-2 text-white mb-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:border-white aria-[invalid=true]:border-red-400"
                            />
                            {emailError && <p id="assessment-email-error" className="text-sm text-red-300 mb-2">{emailError}</p>}
                            {submitError && <p role="alert" className="text-sm text-red-200 mb-2">{submitError}</p>}
                            <div>
                                <button
                                    type="submit"
                                    aria-disabled={isSubmitting || undefined}
                                    className={`bg-green-700 hover:bg-green-800 text-white px-6 py-2 rounded font-semibold transition-colors w-full md:w-auto mt-2 aria-disabled:opacity-50 ${FOCUS_RING}`}
                                >
                                    {isSubmitting ? 'Submitting...' : 'Submit to Record'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            )}
        </section>
    );
};

export default LessonAssessment;
