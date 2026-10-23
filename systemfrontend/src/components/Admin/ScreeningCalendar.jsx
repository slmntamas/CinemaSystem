import { useState, useMemo } from 'react';

const DAY_NAMES = ['Vasárnap', 'Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat'];
const HOUR_WIDTH = 48;   
const LANE_HEIGHT = 44;

// A hét hétfői napja (00:00)
const getMonday = (date) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
};

const formatTime = (ms) =>
    new Date(ms).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });

function ScreeningCalendar({ screenings }) {
    const [weekStart, setWeekStart] = useState(() => getMonday(new Date()));
    const [roomFilter, setRoomFilter] = useState('all');

    const rooms = useMemo(
        () => [...new Set(screenings.map(s => s.roomName))].sort(),
        [screenings]
    );

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);

    const shiftWeek = (weeks) => {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + weeks * 7);
        setWeekStart(d);
    };

    // Napok + a rájuk eső szegmensek
    const days = useMemo(() => {
        const filtered = roomFilter === 'all'
            ? screenings
            : screenings.filter(s => s.roomName === roomFilter);

        return Array.from({ length: 7 }, (_, i) => {
            const dayStart = new Date(weekStart);
            dayStart.setDate(dayStart.getDate() + i);
            const dayEnd = new Date(dayStart);
            dayEnd.setDate(dayEnd.getDate() + 1);

            const segments = filtered
                .map(s => {
                    const start = new Date(s.startTime).getTime();
                    const movieEnd = start + (s.durationMinutes || 0) * 60000;
                    const cleanEnd = movieEnd + (s.cleanupMinutes || 0) * 60000;
                    return { screening: s, start, movieEnd, cleanEnd };
                })
                .filter(seg => seg.start < dayEnd.getTime() && seg.cleanEnd > dayStart.getTime())
                .sort((a, b) => a.start - b.start);

            // Sávok kiosztása
            const laneEnds = [];
            segments.forEach(seg => {
                let lane = laneEnds.findIndex(end => end <= seg.start);
                if (lane === -1) lane = laneEnds.length;
                laneEnds[lane] = seg.cleanEnd;
                seg.lane = lane;
            });

            return { dayStart, dayEnd, segments, laneCount: Math.max(laneEnds.length, 1) };
        });
    }, [screenings, weekStart, roomFilter]);

    return (
        <div>
            {/* VEZÉRLŐSÁV */}
            <div className="p-6 border-b border-slate-50 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                    <button type="button" onClick={() => shiftWeek(-1)}
                        className="w-10 h-10 rounded-xl bg-white border-2 border-slate-100 text-slate-400 hover:border-blue-500 hover:text-blue-600 font-black transition-all active:scale-95">←</button>
                    <button type="button" onClick={() => setWeekStart(getMonday(new Date()))}
                        className="px-4 h-10 rounded-xl bg-white border-2 border-slate-100 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:border-blue-500 hover:text-blue-600 transition-all active:scale-95">Ma</button>
                    <button type="button" onClick={() => shiftWeek(1)}
                        className="w-10 h-10 rounded-xl bg-white border-2 border-slate-100 text-slate-400 hover:border-blue-500 hover:text-blue-600 font-black transition-all active:scale-95">→</button>
                    <span className="ml-4 text-sm font-black text-slate-900 uppercase tracking-tighter">
                        {weekStart.toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })}
                        {' – '}
                        {weekEnd.toLocaleDateString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric' })}
                    </span>
                </div>

                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded bg-blue-600"></div>
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Film</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded bg-emerald-500"></div>
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Takarítás</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded bg-blue-100 border-2 border-dashed border-blue-400"></div>
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Nem publikus</span>
                        </div>
                    </div>
                    <select
                        value={roomFilter}
                        onChange={(e) => setRoomFilter(e.target.value)}
                        className="bg-slate-50 border-2 border-slate-100 rounded-xl py-2 px-3 text-[10px] font-black uppercase tracking-widest text-slate-700 outline-none focus:border-blue-600"
                    >
                        <option value="all">Minden terem</option>
                        {rooms.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                </div>
            </div>

            {/* IDŐTÁBLA */}
            <div className="overflow-x-auto">
                <div style={{ minWidth: 112 + HOUR_WIDTH * 24 }}>

                    {/* Órák fejléce */}
                    <div className="flex bg-slate-50/50 border-b border-slate-100">
                        <div className="w-28 shrink-0"></div>
                        <div className="flex-1 flex">
                            {Array.from({ length: 24 }, (_, h) => (
                                <div key={h} className="flex-1 py-3 text-center text-[9px] font-black text-slate-400 uppercase border-l border-slate-100">
                                    {String(h).padStart(2, '0')}:00
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Napok */}
                    {days.map(({ dayStart, dayEnd, segments, laneCount }) => {
                        const isToday = dayStart.toDateString() === new Date().toDateString();
                        const total = dayEnd.getTime() - dayStart.getTime();
                        const pct = (t) =>
                            ((Math.min(Math.max(t, dayStart.getTime()), dayEnd.getTime()) - dayStart.getTime()) / total) * 100;

                        return (
                            <div key={dayStart.toISOString()} className="flex border-b border-slate-50">
                                <div className={`w-28 shrink-0 p-4 ${isToday ? 'bg-blue-50/60' : ''}`}>
                                    <p className={`text-[10px] font-black uppercase tracking-tighter ${isToday ? 'text-blue-600' : 'text-slate-900'}`}>
                                        {DAY_NAMES[dayStart.getDay()]}
                                    </p>
                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                        {dayStart.toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })}
                                    </p>
                                </div>

                                <div className="flex-1 relative" style={{ height: laneCount * LANE_HEIGHT + 12 }}>
                                    {/* Órarács */}
                                    {Array.from({ length: 24 }, (_, h) => (
                                        <div key={h} className="absolute top-0 bottom-0 border-l border-slate-100"
                                            style={{ left: `${(h / 24) * 100}%` }}></div>
                                    ))}

                                    {/* Vetítések */}
                                    {segments.map(seg => {
                                        const top = 6 + seg.lane * LANE_HEIGHT;
                                        const movieLeft = pct(seg.start);
                                        const movieWidth = pct(seg.movieEnd) - movieLeft;
                                        const cleanLeft = pct(seg.movieEnd);
                                        const cleanWidth = pct(seg.cleanEnd) - cleanLeft;
                                        const s = seg.screening;
                                        const published = s.showStatus === 'NowShowing';
                                        const tooltip = `${s.movieTitle} • ${s.roomName}${published ? '' : ' (nem publikus)'}\n${formatTime(seg.start)} – ${formatTime(seg.movieEnd)} (film)\n${formatTime(seg.movieEnd)} – ${formatTime(seg.cleanEnd)} (takarítás)`;

                                        return (
                                            <div key={s.id}>
                                                {movieWidth > 0 && (
                                                    <div title={tooltip}
                                                        className={`absolute rounded-lg px-2 flex flex-col justify-center overflow-hidden ${published
                                                            ? 'bg-blue-600 shadow-sm'
                                                            : 'bg-blue-100 border-2 border-dashed border-blue-400'}`}
                                                        style={{ left: `${movieLeft}%`, width: `${movieWidth}%`, top, height: LANE_HEIGHT - 8 }}>
                                                        <span className={`text-[9px] font-black uppercase tracking-tighter leading-tight truncate ${published ? 'text-white' : 'text-blue-700'}`}>{s.movieTitle}</span>
                                                        <span className={`text-[8px] font-bold uppercase leading-tight truncate ${published ? 'text-blue-200' : 'text-blue-400'}`}>
                                                            {formatTime(seg.start)} • {s.roomName}
                                                        </span>
                                                    </div>
                                                )}
                                                {cleanWidth > 0 && (
                                                    <div title={tooltip}
                                                        className={`absolute rounded-lg ${published
                                                            ? 'bg-emerald-500'
                                                            : 'bg-emerald-100 border-2 border-dashed border-emerald-400'}`}
                                                        style={{ left: `${cleanLeft}%`, width: `${cleanWidth}%`, top, height: LANE_HEIGHT - 8 }}></div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

export default ScreeningCalendar;