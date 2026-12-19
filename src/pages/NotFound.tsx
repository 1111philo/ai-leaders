import React from 'react';
import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';

interface NotFoundProps {
    title?: string;
    message?: string;
    linkTo?: string;
    linkLabel?: string;
}

// Shown for unknown addresses (the SPA fallback used to render an empty page)
// and for unknown lesson slugs.
const NotFound: React.FC<NotFoundProps> = ({
    title = 'Page not found',
    message = "We couldn't find the page you were looking for.",
    linkTo = '/',
    linkLabel = 'Go to the home page',
}) => {
    usePageTitle(title);
    return (
        <div className="container mx-auto px-6 py-16 text-center">
            <h1 className="text-4xl font-bold mb-4">{title}</h1>
            <p className="text-gray-300 text-lg mb-8">{message}</p>
            <Link
                to={linkTo}
                className="inline-block px-6 py-3 rounded-full bg-white text-black font-semibold hover:bg-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
                {linkLabel}
            </Link>
        </div>
    );
};

export default NotFound;
