import { useState, useMemo } from 'react';

const DAY_NAMES = ['Vasárnap', 'Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat'];
const START_HOUR = 6;
const HOURS = 24 - START_HOUR;
const LANE_HEIGHT = 44;

const getMonday = (date) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
};

const parseFocus = (value) => {
    if (!value) return null;
    const d = new Date(String(value).length === 10 ? `${value}T00:00:00` : value);
    return isNaN(d.getTime()) ? null : d;
};

const formatTime = (ms) =>
    new Date(ms).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });

function ScreeningCalendar({ screenings, room, focusDate, previewItems = [], compact = false, hideRoomFilter = false, onSelect }) {
    const labelWidth = compact ? 80 : 112;
    const hourWidth = compact ? 40 : 48;

    const [weekStart, setWeekStart] = useState(() => getMonday(parseFocus(focusDate) || new Date()));
    const [roomFilter, setRoomFilter] = useState(room || 'all');
    const [prevFocus, setPrevFocus] = useState(focusDate);
    const [prevRoom, setPrevRoom] = useState(room);

    if (focusDate !== prevFocus) {
        setPrevFocus(focusDate);
        const d = parseFocus(focusDate);
        if (d) setWeekStart(getMonday(d));
    }
    if (room !== prevRoom) {
        setPrevRoom(room);
        setRoomFilter(room || 'all');
    }

    const rooms = useMemo(() => {
        const names = new Set(screenings.map(s => s.roomName));
        if (room && room !== 'all') names.add(room);
        return [...names].sort();
    }, [screenings, room]);

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);

    const shiftWeek = (weeks) => {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + weeks * 7);
        setWeekStart(d);
    };

    const days = useMemo(() => {
        const byRoom = (s) => roomFilter === 'all' || s.roomName === roomFilter;

        const existing = screenings.filter(byRoom).map(s => {
            const start = new Date(s.startTime).getTime();
            const movieEnd = start + (s.durationMinutes || 0) * 60000;
            const cleanEnd = movieEnd + (s.cleanupMinutes || 0) * 60000;
            return { screening: s, start, movieEnd, cleanEnd, preview: false };
        });

        const previews = previewItems.filter(byRoom).map(p => ({
            screening: { id: p.id, movieTitle: p.title, roomName: p.roomName },
            start: p.start, movieEnd: p.movieEnd, cleanEnd: p.cleanEnd,
            preview: true, conflict: p.conflict
        }));

        const all = [...existing, ...previews];

        return Array.from({ length: 7 }, (_, i) => {
            const dayStart = new Date(weekStart);
            dayStart.setDate(dayStart.getDate() + i);
            const dayEnd = new Date(dayStart);
            dayEnd.setDate(dayEnd.getDate() + 1);
            const winStart = new Date(dayStart);
            winStart.setHours(START_HOUR, 0, 0, 0);

            const segments = all
                .filter(seg => seg.start < dayEnd.getTime() && seg.cleanEnd > winStart.getTime())
                .map(seg => ({ ...seg }))
                .sort((a, b) => a.start - b.start);

            const laneEnds = [];
            segments.forEach(seg => {
                let lane = laneEnds.findIndex(end => end <= seg.start);
                if (lane === -1) lane = laneEnds.length;
                laneEnds[lane] = seg.cleanEnd;
                seg.lane = lane;
            });

            return { dayStart, dayEnd, winStart, segments, laneCount: Math.max(laneEnds.length, 1) };
        });
    }, [screenings, previewItems, weekStart, roomFilter]);

    return (
        <div>
            {/* VEZÉRLŐSÁV */}
            <div className={`${compact ? 'px-6 py-4' : 'p-6'} border-b border-slate-50 flex flex-wrap items-center justify-between gap-4`}>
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

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                    <div className="flex flex-wrap items-center gap-4">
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
                        {previewItems.length > 0 && (
                            <>
                                <div className="flex items-center gap-2">
                                    <div className="w-3 h-3 rounded bg-violet-100 border-2 border-dashed border-violet-500"></div>
                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Új</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="w-3 h-3 rounded bg-red-100 border-2 border-dashed border-red-500"></div>
                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Ütközik</span>
                                </div>
                            </>
                        )}
                    </div>
                    {!hideRoomFilter && (
                        <select
                            value={roomFilter}
                            onChange={(e) => setRoomFilter(e.target.value)}
                            className="bg-slate-50 border-2 border-slate-100 rounded-xl py-2 px-3 text-[10px] font-black uppercase tracking-widest text-slate-700 outline-none focus:border-blue-600"
                        >
                            <option value="all">Minden terem</option>
                            {rooms.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                    )}
                </div>
            </div>

            {/* IDŐTÁBLA */}
            <div className="overflow-x-auto">
                <div style={{ minWidth: labelWidth + hourWidth * HOURS }}>

                    <div className="flex bg-slate-50/50 border-b border-slate-100">
                        <div className="shrink-0" style={{ width: labelWidth }}></div>
                        <div className="flex-1 flex">
                            {Array.from({ length: HOURS }, (_, i) => (
                                <div key={i} className="flex-1 py-3 text-center text-[9px] font-black text-slate-400 uppercase border-l border-slate-100">
                                    {String(START_HOUR + i).padStart(2, '0')}:00
                                </div>
                            ))}
                        </div>
                    </div>

                    {days.map(({ dayStart, dayEnd, winStart, segments, laneCount }) => {
                        const isToday = dayStart.toDateString() === new Date().toDateString();
                        const total = dayEnd.getTime() - winStart.getTime();
                        const pct = (t) =>
                            ((Math.min(Math.max(t, winStart.getTime()), dayEnd.getTime()) - winStart.getTime()) / total) * 100;

                        return (
                            <div key={dayStart.toISOString()} className="flex border-b border-slate-50">
                                <div className={`shrink-0 ${compact ? 'p-3' : 'p-4'} ${isToday ? 'bg-blue-50/60' : ''}`} style={{ width: labelWidth }}>
                                    <p className={`text-[10px] font-black uppercase tracking-tighter ${isToday ? 'text-blue-600' : 'text-slate-900'}`}>
                                        {DAY_NAMES[dayStart.getDay()]}
                                    </p>
                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                        {dayStart.toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })}
                                    </p>
                                </div>

                                <div className="flex-1 relative" style={{ height: laneCount * LANE_HEIGHT + 12 }}>
                                    {Array.from({ length: HOURS }, (_, i) => (
                                        <div key={i} className="absolute top-0 bottom-0 border-l border-slate-100"
                                            style={{ left: `${(i / HOURS) * 100}%` }}></div>
                                    ))}

                                    {segments.map(seg => {
                                        const top = 6 + seg.lane * LANE_HEIGHT;
                                        const movieLeft = pct(seg.start);
                                        const movieWidth = pct(seg.movieEnd) - movieLeft;
                                        const cleanLeft = pct(seg.movieEnd);
                                        const cleanWidth = pct(seg.cleanEnd) - cleanLeft;
                                        const s = seg.screening;
                                        const published = s.isPublished === true;

                                        let filmClass, filmText, filmSub, cleanClass, tag = '';
                                        if (seg.preview) {
                                            if (seg.conflict) {
                                                filmClass = 'bg-red-100 border-2 border-dashed border-red-500';
                                                filmText = 'text-red-700';
                                                filmSub = 'text-red-500';
                                                cleanClass = 'bg-red-50 border-2 border-dashed border-red-400';
                                                tag = ' (ÚJ, ütközik)';
                                            } else {
                                                filmClass = 'bg-violet-100 border-2 border-dashed border-violet-500';
                                                filmText = 'text-violet-700';
                                                filmSub = 'text-violet-500';
                                                cleanClass = 'bg-violet-50 border-2 border-dashed border-violet-400';
                                                tag = ' (új)';
                                            }
                                        } else {
                                            filmClass = published ? 'bg-blue-600 shadow-sm' : 'bg-blue-100 border-2 border-dashed border-blue-400';
                                            filmText = published ? 'text-white' : 'text-blue-700';
                                            filmSub = published ? 'text-blue-200' : 'text-blue-400';
                                            cleanClass = published ? 'bg-emerald-500' : 'bg-emerald-100 border-2 border-dashed border-emerald-400';
                                            tag = published ? '' : ' (nem publikus)';
                                        }

                                        const tooltip = `${s.movieTitle} • ${s.roomName}${tag}\n${formatTime(seg.start)} – ${formatTime(seg.movieEnd)} (film)\n${formatTime(seg.movieEnd)} – ${formatTime(seg.cleanEnd)} (takarítás)`;

                                        return (
                                            <div key={`${seg.preview ? 'p' : 's'}-${s.id}`}>
                                                {movieWidth > 0 && (
                                                    <div title={tooltip}
                                                        onClick={!seg.preview && onSelect ? () => onSelect(s.id) : undefined}
                                                        className={`absolute rounded-lg px-2 flex flex-col justify-center overflow-hidden ${!seg.preview && onSelect ? 'cursor-pointer' : ''} ${filmClass}`}
                                                        style={{ left: `${movieLeft}%`, width: `${movieWidth}%`, top, height: LANE_HEIGHT - 8 }}>
                                                        <span className={`text-[9px] font-black uppercase tracking-tighter leading-tight truncate ${filmText}`}>{s.movieTitle}</span>
                                                        <span className={`text-[8px] font-bold uppercase leading-tight truncate ${filmSub}`}>
                                                            {formatTime(seg.start)} • {s.roomName}
                                                        </span>
                                                    </div>
                                                )}
                                                {cleanWidth > 0 && (
                                                    <div title={tooltip}
                                                        onClick={!seg.preview && onSelect ? () => onSelect(s.id) : undefined}
                                                        className={`absolute rounded-lg ${!seg.preview && onSelect ? 'cursor-pointer' : ''} ${cleanClass}`}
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