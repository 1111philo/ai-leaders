
import React from 'react';
import HeroCta from './HeroCta';
import { jumpToSection } from '../lib/motion';

const Hero: React.FC = () => {
    return (
        <section className="relative min-h-[90vh] flex items-center justify-center overflow-hidden">
            {/* Background gradients */}
            <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-gray-900 via-black to-black opacity-40 z-0"></div>

            <div className="container mx-auto px-6 relative z-10 text-center">
                <div className="inline-block mb-4 px-4 py-1.5 rounded-full border border-white/30 bg-white/10 backdrop-blur-sm">
                    <span className="text-sm font-medium tracking-wide text-gray-300">Cohort 2 - Launched 11/11/26</span>
                </div>

                <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold tracking-tighter [overflow-wrap:anywhere] mb-2 bg-gradient-to-b from-white to-gray-500 bg-clip-text text-transparent pb-2">
                    Harness AI Powers.
                </h1>

                <h2 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tighter [overflow-wrap:anywhere] mb-8 bg-gradient-to-r from-blue-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent pb-2">
                    Connect to Living-Wage Careers.
                </h2>

                <p className="text-lg md:text-xl text-gray-300 max-w-2xl mx-auto mb-10 leading-relaxed">
                    Earn a Micro-credential in AI Literacy &amp; Leadership, build your Digital Portfolio, and accelerate your pathway to Living Wage Careers.
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                    <div className="w-full sm:w-auto pb-1">
                        <HeroCta href="#apply" onClick={(e) => jumpToSection(e, 'apply')}>Get Started</HeroCta>
                    </div>
                    <a
                        href="#about"
                        onClick={(e) => jumpToSection(e, 'about')}
                        className="w-full sm:w-auto px-10 py-5 bg-transparent border border-white/20 text-white font-black rounded-2xl hover:bg-white/5 transition-all uppercase text-xs tracking-[0.2em] flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-black"
                    >
                        Learn More
                    </a>
                </div>
            </div>
        </section>
    );
};

export default Hero;
