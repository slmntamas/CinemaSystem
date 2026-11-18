import { useState, useEffect, useCallback } from 'react';
import dashboardService from '../../services/dashboardService';
import screeningService from '../../services/screeningService';
import ScreeningDetailsModal from '../../components/Admin/ScreeningDetailsModal';

const RANGES = [['today', 'Ma'], ['7', '7 nap'], ['30', '30 nap']];
const METRICS = [['revenue', 'Bevétel'], ['tickets', 'Jegyek'], ['bookings', 'Foglalások']];
const METRIC_COLORS = { revenue: '#2563eb', tickets: '#10b981', bookings: '#8b5cf6' };
const PALETTE = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'];

const LIVE_ROW_HEIGHT = 80;
const LIVE_VISIBLE = 3;
const LIST_ROW_HEIGHT = 56;
const LIST_VISIBLE = 10;

const STATUS_LABELS = {
    Finished: ['Lement', 'text-slate-300'],
    Running: ['Fut', 'text-emerald-600'],
    Upcoming: ['Hátravan', 'text-blue-600'],
};

const ROOM_STATES = {
    InUse: ['Használatban', 'text-blue-600'],
    Cleaning: ['Takarítás', 'text-amber-600'],
    Free: ['Szabad', 'text-emerald-600'],
};

const ft = (n) => `${Math.round(n || 0).toLocaleString('hu-HU')} Ft`;

const oneDecimal = (n) => n.toLocaleString('hu-HU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const fmtTime = (v) => new Date(v).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });

const compact = (v) => {
    if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
    if (v >= 1000) return `${Math.round(v / 1000)}e`;
    return String(Math.round(v));
};

const niceMax = (v) => {
    if (v <= 0) return 1;
    const exp = Math.pow(10, Math.floor(Math.log10(v)));
    const f = v / exp;
    const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return nf * exp;
};

const percentOf = (sold, capacity) => (capacity > 0 ? Math.round((sold / capacity) * 100) : 0);

const Empty = ({ children = 'Nincs adat az időszakban' }) => (
    <p className="py-10 text-center text-[10px] font-bold text-slate-300 uppercase italic tracking-widest">{children}</p>
);

const BlockTitle = ({ children, right }) => (
    <div className="flex items-center gap-4">
        <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{children}</h3>
        <div className="h-px flex-1 bg-slate-100"></div>
        {right}
    </div>
);

const Delta = ({ cur, prev, points = false, inverse = false }) => {
    if (!points && !prev) {
        return <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Nincs előző adat</p>;
    }

    const diff = points ? cur - prev : ((cur - prev) / prev) * 100;
    if (Math.abs(diff) < 0.05) {
        return <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Változatlan</p>;
    }

    const good = inverse ? diff < 0 : diff > 0;
    return (
        <p className={`text-[10px] font-black uppercase tracking-widest ${good ? 'text-emerald-600' : 'text-red-500'}`}>
            {diff > 0 ? '+' : '−'}{oneDecimal(Math.abs(diff))}{points ? ' százalékpont' : '%'}
        </p>
    );
};

const KpiCell = ({ label, value, sub, children }) => (
    <div className="px-8 py-6 flex flex-col gap-2 min-w-0">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
        <p className="text-2xl font-black text-slate-900 tracking-tighter leading-none truncate">{value}</p>
        {sub && <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{sub}</p>}
        {children}
    </div>
);

const AreaChart = ({ data, valueKey, color, format, gid }) => {
    const [hover, setHover] = useState(null);
    const W = 640, H = 260, L = 52, R = 16, T = 16, B = 32;
    const n = data.length;
    const max = niceMax(Math.max(...data.map(d => d[valueKey]), 0));
    const x = (i) => (n === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (n - 1));
    const y = (v) => T + (1 - v / max) * (H - T - B);

    const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i)} ${y(d[valueKey])}`).join(' ');
    const area = `${line} L${x(n - 1)} ${H - B} L${x(0)} ${H - B} Z`;
    const step = Math.ceil(n / 8);

    const onMove = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const px = ((e.clientX - r.left) / r.width) * W;
        let best = 0, dist = Infinity;
        data.forEach((_, i) => {
            const d = Math.abs(x(i) - px);
            if (d < dist) { dist = d; best = i; }
        });
        setHover(best);
    };

    return (
        <div className="relative">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
                <defs>
                    <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity="0.28" />
                        <stop offset="100%" stopColor={color} stopOpacity="0" />
                    </linearGradient>
                </defs>

                {[0, 1, 2, 3, 4].map(i => {
                    const v = (max * i) / 4;
                    return (
                        <g key={i}>
                            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeDasharray={i === 0 ? '0' : '3 4'} />
                            <text x={L - 8} y={y(v) + 3} textAnchor="end" fontSize="9" fontWeight="700" fill="#94a3b8">{compact(v)}</text>
                        </g>
                    );
                })}

                {data.map((d, i) => i % step === 0 && (
                    <text key={i} x={x(i)} y={H - 10} textAnchor="middle" fontSize="9" fontWeight="700" fill="#94a3b8">{d.label}</text>
                ))}

                <path d={area} fill={`url(#${gid})`} />
                <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />

                {hover !== null && (
                    <g>
                        <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke={color} strokeOpacity="0.4" strokeDasharray="3 3" />
                        <circle cx={x(hover)} cy={y(data[hover][valueKey])} r="5" fill="#fff" stroke={color} strokeWidth="2.5" />
                    </g>
                )}
            </svg>

            {hover !== null && (
                <div className="absolute top-0 pointer-events-none -translate-x-1/2 bg-slate-900 text-white rounded-xl px-3 py-2 shadow-xl"
                    style={{ left: `${(x(hover) / W) * 100}%` }}>
                    <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">{data[hover].label}</p>
                    <p className="text-xs font-black">{format(data[hover][valueKey])}</p>
                </div>
            )}
        </div>
    );
};

const Donut = ({ items }) => {
    const total = items.reduce((s, i) => s + i.count, 0);
    if (total === 0) return <Empty />;

    const R = 56, C = 2 * Math.PI * R;
    const segments = items.reduce((acc, it) => {
        const len = (it.count / total) * C;
        const start = acc.length > 0 ? acc[acc.length - 1].start + acc[acc.length - 1].len : 0;
        return [...acc, { ...it, len, start }];
    }, []);

    return (
        <div className="flex flex-col items-center gap-6">
            <svg viewBox="0 0 160 160" className="w-40 h-40 shrink-0 -rotate-90">
                <circle cx="80" cy="80" r={R} fill="none" stroke="#f1f5f9" strokeWidth="22" />
                {segments.map((seg, i) => (
                    <circle key={seg.name} cx="80" cy="80" r={R} fill="none" stroke={PALETTE[i % PALETTE.length]}
                        strokeWidth="22" strokeDasharray={`${seg.len} ${C - seg.len}`} strokeDashoffset={-seg.start} />
                ))}
                <g className="rotate-90 origin-center">
                    <text x="80" y="78" textAnchor="middle" fontSize="24" fontWeight="900" fill="#0f172a">{total}</text>
                    <text x="80" y="94" textAnchor="middle" fontSize="8" fontWeight="800" fill="#94a3b8" letterSpacing="1.5">JEGY</text>
                </g>
            </svg>

            <div className="w-full space-y-2.5">
                {items.map((it, i) => (
                    <div key={it.name} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: PALETTE[i % PALETTE.length] }}></span>
                            <span className="text-[10px] font-black text-slate-600 uppercase tracking-wider truncate">{it.name}</span>
                        </div>
                        <span className="text-[10px] font-black text-slate-900 whitespace-nowrap">
                            {it.count} <span className="text-slate-400">– {Math.round((it.count / total) * 100)}%</span>
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
};

const BarList = ({ items }) => {
    const max = Math.max(...items.map(i => i.count), 0);
    if (max === 0) return <Empty />;

    return (
        <div className="space-y-4">
            {items.map((it, i) => (
                <div key={it.name} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-[10px] font-black text-slate-600 uppercase tracking-wider truncate">{it.name}</span>
                        <span className="text-[10px] font-black text-slate-900 whitespace-nowrap">{it.count} <span className="text-slate-400">• {ft(it.revenue)}</span></span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${(it.count / max) * 100}%`, background: PALETTE[i % PALETTE.length] }}></div>
                    </div>
                </div>
            ))}
        </div>
    );
};

const MovieList = ({ movies }) => {
    if (movies.length === 0) return <Empty>Nincs film az időszakban</Empty>;
    const max = Math.max(...movies.map(m => m.revenue), 0);

    return (
        <div className="h-[300px] overflow-y-auto pr-2 space-y-4">
            {movies.map((m, i) => (
                <div key={m.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                        <span className="text-[10px] font-black text-slate-700 uppercase tracking-wider truncate">
                            <span className="text-slate-300 mr-2">{i + 1}.</span>{m.title}
                        </span>
                        <span className="text-[10px] font-black text-slate-900 whitespace-nowrap">
                            {ft(m.revenue)} <span className="text-slate-400">• {m.tickets} jegy</span>
                        </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full bg-blue-600" style={{ width: `${max > 0 ? (m.revenue / max) * 100 : 0}%` }}></div>
                    </div>
                </div>
            ))}
        </div>
    );
};

const ScrollList = ({ rowHeight, visible, items, empty, children }) => {
    if (items.length === 0) return <Empty>{empty}</Empty>;

    return (
        <div className="overflow-y-auto pr-2" style={{ maxHeight: rowHeight * visible }}>
            {items.map(item => children(item))}
        </div>
    );
};

function Dashboard() {
    const [range, setRange] = useState('7');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [metric, setMetric] = useState('revenue');
    const [detailsScreening, setDetailsScreening] = useState(null);
    const [now, setNow] = useState(() => Date.now());

    const load = useCallback(async () => {
        setLoading(true);
        setError(false);
        try {
            setData(await dashboardService.get(range));
            setNow(Date.now());
        } catch (err) {
            console.error("Hiba a vezérlőpult betöltésekor:", err);
            setError(true);
        } finally {
            setLoading(false);
        }
    }, [range]);

    useEffect(() => {
        load();
    }, [load]);

    const openDetails = async (id) => {
        try {
            setDetailsScreening(await screeningService.getDetails(id));
        } catch (err) {
            console.error(err);
            alert("Nem sikerült betölteni a vetítés adatlapját.");
        }
    };

    const reloadDetails = async (id) => {
        await load();
        try {
            setDetailsScreening(await screeningService.getDetails(id));
        } catch (err) {
            console.error(err);
        }
    };

    const minutesUntil = (v) => Math.max(0, Math.round((new Date(v).getTime() - now) / 60000));

    const nextStartLabel = (v) => {
        if (!v) return 'Nincs kiírva';
        const date = new Date(v);
        const sameDay = date.toDateString() === new Date(now).toDateString();
        return sameDay
            ? `Ma ${fmtTime(v)}`
            : `${date.toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })} ${fmtTime(v)}`;
    };

    const cur = data?.current.summary;
    const prev = data?.previous.summary;
    const series = data?.series || [];
    const hasSeries = series.some(s => s.revenue > 0 || s.tickets > 0 || s.bookings > 0);

    const total = cur ? cur.bookings + cur.cancelled : 0;
    const prevTotal = prev ? prev.bookings + prev.cancelled : 0;
    const cancelRate = total > 0 ? (cur.cancelled / total) * 100 : 0;
    const prevCancelRate = prevTotal > 0 ? (prev.cancelled / prevTotal) * 100 : 0;

    const liveRow = (s, info) => {
        const pct = percentOf(s.sold, s.capacity);
        return (
            <button key={s.id} type="button" onClick={() => openDetails(s.id)}
                className="w-full text-left flex flex-col justify-center border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60 transition-all px-2"
                style={{ height: LIVE_ROW_HEIGHT }}>
                <h4 className="text-sm font-black tracking-tighter text-slate-900 uppercase leading-tight truncate">{s.movieTitle}</h4>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1 truncate">{s.roomName} • {info}</p>
                <p className="text-[9px] font-black text-slate-600 uppercase tracking-widest mt-1">{s.sold} / {s.capacity} szék • {pct}%</p>
            </button>
        );
    };

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8 text-left">

            <header className="flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Vezérlőpult</h1>
                    <div className="h-1 w-20 bg-blue-600 mt-2"></div>
                </div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hidden sm:block">
                    {new Date(now).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
                </p>
            </header>

            {error && (
                <p className="text-red-500 text-[10px] font-black uppercase tracking-widest text-center">
                    A vezérlőpult adatai nem tölthetők be.
                </p>
            )}

            <div className={`bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden transition-opacity ${loading ? 'opacity-60' : ''}`}>

                <div className="px-8 py-5 bg-slate-50/50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex p-1 bg-slate-100 rounded-2xl shadow-inner">
                        {RANGES.map(([value, label]) => (
                            <button key={value} type="button" onClick={() => setRange(value)}
                                className={`px-5 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all ${range === value ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                {label}
                            </button>
                        ))}
                    </div>
                    <button type="button" onClick={load} disabled={loading}
                        className="px-5 py-2.5 bg-white border-2 border-slate-100 hover:border-blue-500 text-slate-500 hover:text-blue-600 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50">
                        {loading ? 'Frissítés...' : 'Frissítés'}
                    </button>
                </div>

                {!data ? (
                    !error && (
                        <div className="py-40 text-center font-bold text-slate-300 animate-pulse uppercase text-[10px] tracking-[0.3em]">
                            Adatok betöltése...
                        </div>
                    )
                ) : (
                    <>
                        <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-slate-100">
                            <KpiCell label="Bevétel" value={ft(cur.revenue)} sub="Vásárlás ideje szerint">
                                <Delta cur={cur.revenue} prev={prev.revenue} />
                            </KpiCell>
                            <KpiCell label="Eladott jegy" value={`${cur.tickets} db`} sub={`${cur.bookings} foglalás`}>
                                <Delta cur={cur.tickets} prev={prev.tickets} />
                            </KpiCell>
                            <KpiCell label="Telítettség" value={`${data.current.occupancy}%`}
                                sub={`${data.current.sold} / ${data.current.capacity} szék • vetítés ideje szerint`}>
                                <Delta cur={data.current.occupancy} prev={data.previous.occupancy} points />
                            </KpiCell>
                            <KpiCell label="Lemondási arány" value={`${oneDecimal(cancelRate)}%`} sub={`${cur.cancelled} lemondott`}>
                                <Delta cur={cancelRate} prev={prevCancelRate} points inverse />
                            </KpiCell>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 lg:divide-x divide-slate-100 border-t border-slate-100">
                            <div className="lg:col-span-2 px-8 py-8 space-y-5">
                                <BlockTitle right={
                                    <div className="flex p-1 bg-slate-100 rounded-xl shadow-inner">
                                        {METRICS.map(([value, label]) => (
                                            <button key={value} type="button" onClick={() => setMetric(value)}
                                                className={`px-4 py-1.5 rounded-lg text-[9px] font-black tracking-widest uppercase transition-all ${metric === value ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                }>
                                    {data.days === 1 ? 'Alakulás óránként' : 'Alakulás naponként'}
                                </BlockTitle>

                                {hasSeries ? (
                                    <AreaChart key={metric} data={series} valueKey={metric}
                                        color={METRIC_COLORS[metric]}
                                        format={metric === 'revenue' ? ft : (v) => `${v} db`}
                                        gid={`g-main-${metric}`} />
                                ) : <Empty />}
                            </div>

                            <div className="px-8 py-8 space-y-5 border-t lg:border-t-0 border-slate-100">
                                <BlockTitle>Filmek az időszakban</BlockTitle>
                                <MovieList movies={data.movies} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 lg:divide-x divide-slate-100 border-t border-slate-100">
                            <div className="px-8 py-8 space-y-5">
                                <BlockTitle>Jegytípusok</BlockTitle>
                                <Donut items={data.ticketTypes} />
                            </div>
                            <div className="px-8 py-8 space-y-5 border-t lg:border-t-0 border-slate-100">
                                <BlockTitle>Széktípusok</BlockTitle>
                                <BarList items={data.seatCategories} />
                            </div>
                            <div className="px-8 py-8 space-y-5 border-t lg:border-t-0 border-slate-100">
                                <BlockTitle>Vetítéstípusok</BlockTitle>
                                <BarList items={data.screeningTypes} />
                            </div>
                        </div>

                        <div className="px-8 py-5 bg-slate-50/50 border-y border-slate-100">
                            <h2 className="font-black text-sm uppercase tracking-[0.2em] text-slate-900">Ma / élő</h2>
                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                                Az időszakválasztótól független, csak publikált vetítések
                            </p>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 lg:divide-x divide-slate-100">
                            <div className="lg:col-span-2 px-8 py-8 space-y-5">
                                <BlockTitle>Most futó vetítések – {data.running.length}</BlockTitle>
                                <ScrollList rowHeight={LIVE_ROW_HEIGHT} visible={LIVE_VISIBLE} items={data.running} empty="Most nem fut vetítés">
                                    {(s) => liveRow(s, `${fmtTime(s.startTime)} – ${fmtTime(s.endTime)} • ${minutesUntil(s.endTime)} perc van hátra`)}
                                </ScrollList>
                            </div>
                            <div className="px-8 py-8 space-y-5 border-t lg:border-t-0 border-slate-100">
                                <BlockTitle>Egy órán belül – {data.soon.length}</BlockTitle>
                                <ScrollList rowHeight={LIVE_ROW_HEIGHT} visible={LIVE_VISIBLE} items={data.soon} empty="Egy órán belül nem indul vetítés">
                                    {(s) => liveRow(s, `${fmtTime(s.startTime)} • ${minutesUntil(s.startTime)} perc múlva`)}
                                </ScrollList>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 lg:divide-x divide-slate-100 border-t border-slate-100">
                            <div className="lg:col-span-2 px-8 py-8 space-y-5">
                                <BlockTitle>Mai vetítések – {data.today.length}</BlockTitle>
                                <ScrollList rowHeight={LIST_ROW_HEIGHT} visible={LIST_VISIBLE} items={data.today} empty="Ma nincs publikált vetítés">
                                    {(s) => {
                                        const [label, color] = STATUS_LABELS[s.status] || ['—', 'text-slate-400'];
                                        return (
                                            <button key={s.id} type="button" onClick={() => openDetails(s.id)}
                                                className="w-full text-left flex items-center gap-4 border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60 transition-all px-2"
                                                style={{ height: LIST_ROW_HEIGHT }}>
                                                <span className="w-12 shrink-0 text-sm font-black text-slate-900">{fmtTime(s.startTime)}</span>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-xs font-black text-slate-900 uppercase tracking-tighter truncate">{s.movieTitle}</p>
                                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">{s.roomName}</p>
                                                </div>
                                                <span className="w-28 shrink-0 text-right text-[9px] font-black text-slate-600 uppercase tracking-widest">
                                                    {s.sold} / {s.capacity} • {percentOf(s.sold, s.capacity)}%
                                                </span>
                                                <span className={`w-20 shrink-0 text-right text-[9px] font-black uppercase tracking-widest ${color}`}>{label}</span>
                                            </button>
                                        );
                                    }}
                                </ScrollList>
                            </div>

                            <div className="px-8 py-8 space-y-5 border-t lg:border-t-0 border-slate-100">
                                <BlockTitle>Termek – {data.rooms.length}</BlockTitle>
                                <ScrollList rowHeight={LIST_ROW_HEIGHT} visible={LIST_VISIBLE} items={data.rooms} empty="Nincs terem">
                                    {(r) => {
                                        const [state, stateColor] = ROOM_STATES[r.state] || ['—', 'text-slate-400'];
                                        return (
                                            <div key={r.id}
                                                className="flex items-center gap-3 border-b border-slate-100 last:border-b-0 px-2"
                                                style={{ height: LIST_ROW_HEIGHT }}>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-xs font-black text-slate-900 uppercase tracking-tighter truncate">{r.roomName}</p>
                                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest truncate">
                                                        <span className={r.isActive ? 'text-emerald-600' : 'text-slate-300'}>{r.isActive ? 'Aktív' : 'Inaktív'}</span>
                                                        {' • '}Következő: {nextStartLabel(r.nextStart)}
                                                    </p>
                                                </div>
                                                <span className={`shrink-0 text-[9px] font-black uppercase tracking-widest ${stateColor}`}>{state}</span>
                                            </div>
                                        );
                                    }}
                                </ScrollList>
                            </div>
                        </div>
                    </>
                )}
            </div>

            <ScreeningDetailsModal
                screening={detailsScreening}
                onClose={() => setDetailsScreening(null)}
                onReload={reloadDetails}
            />
        </div>
    );
}

export default Dashboard;