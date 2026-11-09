import { useRef, useEffect, useCallback, useState } from 'react';
import PosterCard from './PosterCard';

const CARD_WIDTH = 200;
const GAP = 24;
const STEP = CARD_WIDTH + GAP;

function MovieCarousel({ movies, loading, showStatus = false, showReason = false }) {
    const trackRef = useRef(null);
    const [canLoop, setCanLoop] = useState(false);
    const wrapRef = useRef(null);
    const [visibleCount, setVisibleCount] = useState(5);

    const items = canLoop ? [...movies, ...movies, ...movies] : movies;
    const setWidth = movies.length * STEP;

    useEffect(() => {
        const el = wrapRef.current;
        if (!el) return;

        const check = () => {
            const available = el.clientWidth - 112;
            const fit = Math.max(1, Math.floor((available + GAP) / STEP));
            setVisibleCount(fit);
            setCanLoop(movies.length > fit);
        };

        check();
        window.addEventListener('resize', check);
        return () => window.removeEventListener('resize', check);
    }, [movies.length, loading]);

    useEffect(() => {
        const el = trackRef.current;
        if (el && canLoop) el.scrollLeft = setWidth;
    }, [canLoop, setWidth]);

    const handleScroll = useCallback(() => {
        const el = trackRef.current;
        if (!el || !canLoop) return;
        if (el.scrollLeft < setWidth * 0.5) el.scrollLeft += setWidth;
        else if (el.scrollLeft > setWidth * 1.5) el.scrollLeft -= setWidth;
    }, [canLoop, setWidth]);

    const scrollByCards = (dir) => {
        trackRef.current?.scrollBy({ left: dir * STEP * 2, behavior: 'smooth' });
    };

    if (loading) {
        return (
            <div className="flex gap-6 overflow-hidden">
                {[1, 2, 3, 4, 5].map(i => (
                    <div key={i} style={{ width: CARD_WIDTH }} className="shrink-0 aspect-[2/3] bg-slate-800 rounded-[1.75rem] animate-pulse"></div>
                ))}
            </div>
        );
    }

    if (movies.length === 0) return null;

    return (
        <div ref={wrapRef} className="relative group/carousel px-14">
            <div
                ref={trackRef}
                onScroll={handleScroll}
                style={{ width: visibleCount * STEP - GAP }}
                className="mx-auto flex gap-6 overflow-x-auto py-4 -my-4 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
                {items.map((movie, i) => (
                    <div key={`${movie.id}-${i}`} style={{ width: CARD_WIDTH }} className="shrink-0 snap-start">
                        <PosterCard movie={movie} showStatus={showStatus} showReason={showReason} />
                    </div>
                ))}
            </div>

            {canLoop && (
                <>
                    <button type="button" onClick={() => scrollByCards(-1)} aria-label="Előző"
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-11 h-11 rounded-2xl bg-slate-900 border border-white/10 shadow-xl flex items-center justify-center hover:border-amber-400 transition-all active:scale-95">
                        <span className="inline-block w-0 h-0 border-y-[7px] border-y-transparent border-r-[11px] border-r-amber-400"></span>
                    </button>
                    <button type="button" onClick={() => scrollByCards(1)} aria-label="Következő"
                        className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 rounded-2xl bg-slate-900 border border-white/10 shadow-xl flex items-center justify-center hover:border-amber-400 transition-all active:scale-95">
                        <span className="inline-block w-0 h-0 border-l-[11px] border-l-amber-400 border-y-[7px] border-y-transparent"></span>
                    </button>
                </>
            )}
        </div>
    );
}

export default MovieCarousel;