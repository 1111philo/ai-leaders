
import React from 'react';
import { Link } from 'react-router-dom';
import { useProgress } from '../hooks/useProgress';
import { usePageTitle } from '../hooks/usePageTitle';
import { domainName, getLessons } from '../lib/lessons';

const Lessons: React.FC = () => {
    usePageTitle('Curriculum Lessons');
    const lessons = getLessons();
    const { isLessonComplete, getDomainProgress } = useProgress();
    const domainProgress = getDomainProgress(lessons);

    return (
        <div className="container mx-auto px-6 py-12">
            <h1 className="text-4xl font-bold mb-8">Curriculum Lessons</h1>

            {/* Progress Dashboard. The h2s keep the outline h1 > h2 > h3 without
                changing the visual design. */}
            <section aria-labelledby="progress-heading">
                <h2 id="progress-heading" className="sr-only">Your progress by domain</h2>
                <ul className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-12 list-none m-0 p-0">
                    {Object.entries(domainProgress).map(([domain, stats]) => (
                        <li key={domain} className="bg-zinc-900 border border-white/30 p-4 rounded-lg">
                            <h3 className="text-sm font-semibold text-zinc-300 mb-1">{domainName(domain)}</h3>
                            <div className="flex items-end gap-2 mb-2">
                                <span className="text-2xl font-bold text-white">{stats.completed}</span>
                                <span className="text-sm text-zinc-400 mb-1">/ {stats.total} completed</span>
                            </div>
                            {/* The numbers above carry the information; the bar is decoration. */}
                            <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden" aria-hidden="true">
                                <div
                                    className="bg-purple-500 h-full transition-all duration-500 motion-reduce:transition-none"
                                    style={{ width: `${(stats.completed / stats.total) * 100}%` }}
                                />
                            </div>
                        </li>
                    ))}
                </ul>
            </section>

            <section aria-labelledby="lessons-heading">
                <h2 id="lessons-heading" className="sr-only">All lessons</h2>
                <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 list-none m-0 p-0">
                    {lessons.map((lesson) => (
                        <li key={lesson.slug}>
                            <Link
                                to={`/lessons/${lesson.slug}`}
                                className="block group h-full rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                            >
                                <div className="bg-zinc-900 border border-white/30 p-6 rounded-lg h-full transition-all duration-300 group-hover:bg-zinc-800 group-hover:border-white/30 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100">
                                    <div className="flex justify-between items-start mb-2">
                                        <span className={`text-xs font-semibold px-2 py-0.5 rounded ${lesson.domain === 'Domain' ? 'bg-gray-700' :
                                            lesson.domain === '0. Foundations' ? 'bg-blue-900 text-blue-100' :
                                                lesson.domain === '1. AI Leadership' ? 'bg-purple-900 text-purple-100' :
                                                    lesson.domain === '2. WordPress' ? 'bg-orange-900 text-orange-100' :
                                                        'bg-green-900 text-green-100' // Success Skills
                                            }`}>
                                            {domainName(lesson.domain)}
                                        </span>
                                        <div className="flex items-center gap-2">
                                            {isLessonComplete(lesson.id) && (
                                                <span className="text-green-400 text-xs font-bold border border-green-500/30 bg-green-900/20 px-2 py-0.5 rounded">
                                                    <span aria-hidden="true">✓ </span>DONE
                                                </span>
                                            )}
                                            <span className="text-zinc-400 text-xs">
                                                <span className="sr-only">Lesson </span>{lesson.id}
                                            </span>
                                        </div>
                                    </div>
                                    <h3 className="text-xl font-bold mb-2 group-hover:text-white text-zinc-100">{lesson.title}</h3>
                                    <p className="text-zinc-400 text-sm mb-4">{lesson.progression}</p>
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    );
};

export default Lessons;
