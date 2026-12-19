
import React from 'react';
import { useParams, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import LessonAssessment from '../components/LessonAssessment';
import LessonChat from '../components/LessonChat';
import { usePageTitle } from '../hooks/usePageTitle';
import { domainName, getLesson } from '../lib/lessons';
import NotFound from './NotFound';

const BACK_LINK_CLASS = 'text-zinc-300 hover:text-white underline-offset-4 hover:underline mb-6 inline-block rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black';

const LessonDetail: React.FC = () => {
    const { slug } = useParams<{ slug: string }>();
    const lesson = getLesson(slug);

    if (!lesson) {
        // A mistyped or retired lesson link used to sit on "Loading lesson..."
        // forever. Say what happened and offer a way back.
        return (
            <NotFound
                title="Lesson not found"
                message="We couldn't find that lesson. It may have been renamed or removed."
                linkTo="/lessons"
                linkLabel="Browse all lessons"
            />
        );
    }

    return <LessonView key={lesson.slug} lesson={lesson} />;
};

const LessonView: React.FC<{ lesson: NonNullable<ReturnType<typeof getLesson>> }> = ({ lesson }) => {
    usePageTitle(lesson.title);

    return (
        <div className="container mx-auto px-6 py-12 flex flex-col lg:flex-row gap-12">
            <div className="flex-1 min-w-0">
                <Link to="/lessons" className={BACK_LINK_CLASS}><span aria-hidden="true">&larr; </span>Back to Curriculum</Link>
                <div className="mb-8">
                    <p className="text-sm text-purple-300 font-semibold">{domainName(lesson.domain)} <span aria-hidden="true">&bull;</span><span className="sr-only">, lesson</span> {lesson.id}</p>
                    <h1 className="text-4xl font-bold mt-2 mb-4">{lesson.title}</h1>
                    <div className="prose prose-invert prose-lg max-w-none [overflow-wrap:anywhere]">
                        <ReactMarkdown>{lesson.body}</ReactMarkdown>
                    </div>
                </div>

                <div className="mt-16 border-t border-white/30 pt-8">
                    <LessonAssessment
                        lessonTitle={lesson.title}
                        lessonId={lesson.id}
                        masteryCriteria={lesson.masteryCriteria}
                    />
                </div>
            </div>

            <div className="lg:w-1/3 border-l-0 lg:border-l border-white/30 pl-0 lg:pl-12 pt-8 lg:pt-0">
                <div className="lg:sticky lg:top-24">
                    <LessonChat
                        lessonContext={lesson.raw}
                        lessonTitle={lesson.title}
                        masteryCriteria={lesson.masteryCriteria}
                    />
                </div>
            </div>
        </div>
    );
};

export default LessonDetail;
