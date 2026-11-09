import { useState, useEffect, useCallback } from 'react';
import dashboardService from '../../services/dashboardService';
import screeningService from '../../services/screeningService';
import ScreeningDetailsModal from '../../components/Admin/ScreeningDetailsModal';
import roomService from '../../services/roomService';

const RANGES = [['today', 'Ma'], ['7', '7 nap'], ['30', '30 nap']];
const PALETTE = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'];

const ft = (n) => `${Math.round(n || 0).toLocaleString('hu-HU')} Ft`;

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

const Card = ({ children, className = '' }) => (
    <div className={`bg-white rounded-[2rem] border border-slate-100 shadow-sm ${className}`}>{children}</div>
);

const CardTitle = ({ children, right }) => (
    <div className="flex items-center justify-between gap-4 mb-5">
        <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{children}</h3>
        {right}
    </div>
);

const Empty = ({ children = 'Nincs adat az időszakban' }) => (
    <p className="py-10 text-center text-[10px] font-bold text-slate-300 uppercase italic tracking-widest">{children}</p>
);

const Delta = ({ cur, prev }) => {
    if (!prev) {
        return cur > 0
            ? <span className="text-blue-600 text-[9px] font-black uppercase tracking-wider">új</span>
            : <span className="text-[9px] font-black text-slate-300">—</span>;
    }
    const pct = ((cur - prev) / prev) * 100;
    const up = pct >= 0;
    return (
        <span className={`text-[9px] font-black tracking-wider ${up ? 'text-emerald-600' : 'text-red-500'}`}>
            {up ? '+' : '−'}{Math.abs(pct).toFixed(1)}%
        </span>
    );
};

const Sparkline = ({ values, color, gid }) => {
    const W = 120, H = 36, P = 2;
    const max = Math.max(...values, 1);
    const n = values.length;
    const x = (i) => (n === 1 ? W / 2 : P + (i * (W - 2 * P)) / (n - 1));
    const y = (v) => H - P - (v / max) * (H - 2 * P);
    const line = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i)} ${y(v)}`).join(' ');
    const area = `${line} L${x(n - 1)} ${H} L${x(0)} ${H} Z`;

    return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-9" preserveAspectRatio="none">
            <defs>
                <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity="0.25" />
                    <stop offset="100%" stopColor={color} stopOpacity="0" />
                </linearGradient>
            </defs>
            <path d={area} fill={`url(#${gid})`} />
            <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
    );
};

const Kpi = ({ label, value, cur, prev, sub, spark, color, gid, bar }) => (
    <Card className="p-6 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
            <Delta cur={cur} prev={prev} />
        </div>
        <p className="text-2xl font-black text-slate-900 tracking-tighter leading-none">{value}</p>
        {spark && <Sparkline values={spark} color={color} gid={gid} />}
        {bar !== undefined && (
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${Math.min(bar, 100)}%` }}></div>
            </div>
        )}
        {sub && <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{sub}</p>}
    </Card>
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

            <div className="flex-1 w-full space-y-2.5">
                {items.map((it, i) => (
                    <div key={it.name} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: PALETTE[i % PALETTE.length] }}></span>
                            <span className="text-[10px] font-black text-slate-600 uppercase tracking-wider truncate">{it.name}</span>
                        </div>
                        <span className="text-[10px] font-black text-slate-900 whitespace-nowrap">
                            {it.count} <span className="text-slate-400">({Math.round((it.count / total) * 100)}%)</span>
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
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black text-slate-600 uppercase tracking-wider">{it.name}</span>
                        <span className="text-[10px] font-black text-slate-900">{it.count} <span className="text-slate-400">• {ft(it.revenue)}</span></span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${(it.count / max) * 100}%`, background: PALETTE[i % PALETTE.length] }}></div>
                    </div>
                </div>
            ))}
        </div>
    );
};

const KpiCell = ({ label, value, cur, prev, spark, color, gid, sub }) => (
    <div className="px-8 py-6 flex flex-col gap-2.5 min-w-0">
        <div className="flex items-start justify-between gap-2">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
            {cur !== undefined && <Delta cur={cur} prev={prev} />}
        </div>
        <p className="text-2xl font-black text-slate-900 tracking-tighter leading-none truncate">{value}</p>
        {spark && <Sparkline values={spark} color={color} gid={gid} />}
        {sub && <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{sub}</p>}
    </div>
);

const Section = ({ title, right, children }) => (
    <section className="px-8 py-8 border-t border-slate-100 space-y-5">
        <div className="flex items-center gap-4">
            <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{title}</h3>
            <div className="h-px flex-1 bg-slate-100"></div>
            {right}
        </div>
        {children}
    </section>
);

const ScreeningFeature = ({ title, tone, items, empty, onOpen, render }) => (
    <div className="px-8 py-8 space-y-5">
        <div className="flex items-center gap-3">
            <span className={`w-2 h-2 rounded-full ${tone}`}></span>
            <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">{title}</h3>
        </div>
        {items.length === 0 ? (
            <p className="py-6 text-[10px] font-bold text-slate-300 uppercase italic tracking-widest">{empty}</p>
        ) : (
            <div className="space-y-4">
                {items.map(s => {
                    const pct = s.capacity > 0 ? Math.round((s.sold / s.capacity) * 100) : 0;
                    return (
                        <button key={s.id} type="button" onClick={() => onOpen(s.id)}
                            className="w-full text-left space-y-3 hover:opacity-80 transition-all">
                            <div>
                                <h4 className="text-xl font-black tracking-tighter text-slate-900 uppercase leading-tight">{s.movieTitle}</h4>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{render(s)}</p>
                            </div>
                            <div>
                                <div className="flex justify-between mb-1">
                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{s.sold} / {s.capacity} szék</span>
                                    <span className="text-[9px] font-black text-slate-900">{pct}%</span>
                                </div>
                                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                    <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${Math.min(pct, 100)}%` }}></div>
                                </div>
                            </div>
                        </button>
                    );
                })}
            </div>
        )}
    </div>
);

function Dashboard() {
    const [range, setRange] = useState('7');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [metric, setMetric] = useState('revenue');
    const [detailsScreening, setDetailsScreening] = useState(null);
    const [rooms, setRooms] = useState([]);
    const [now] = useState(() => Date.now());

    const load = useCallback(async () => {
        setLoading(true);
        setError(false);
        try {
            const [dash, roomList] = await Promise.all([dashboardService.get(range), roomService.getAllRooms()]);
            setData(dash);
            setRooms(roomList);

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

    const cur = data?.current.summary;
    const prev = data?.previous.summary;
    const series = data?.series || [];
    const hasSeries = series.some(s => s.revenue > 0 || s.tickets > 0);

    const total = cur ? cur.bookings + cur.cancelled : 0;
    const prevTotal = prev ? prev.bookings + prev.cancelled : 0;
    const cancelRate = total > 0 ? (cur.cancelled / total) * 100 : 0;
    const prevCancelRate = prevTotal > 0 ? (prev.cancelled / prevTotal) * 100 : 0;

    const fmtTime = (v) => new Date(v).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });

    const untilLabel = (v) => {
        const m = Math.max(0, Math.round((new Date(v).getTime() - now) / 60000));
        return m < 60 ? `${m} perc múlva` : m < 1440 ? `${Math.floor(m / 60)} óra ${m % 60} perc múlva` : `${Math.floor(m / 1440)} nap múlva`;
    };

    const leftLabel = (v) => `${Math.max(0, Math.round((new Date(v).getTime() - now) / 60000))} perc van hátra`;

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8 text-left">

            <header className="flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">Vezérlőpult</h1>
                    <div className="h-1 w-20 bg-blue-600 mt-2"></div>
                </div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hidden sm:block">
                    {new Date().toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
                </p>
            </header>

            {error && (
                <div className="bg-red-50 text-red-500 p-4 rounded-2xl text-[10px] font-black uppercase text-center border border-red-100">
                    A vezérlőpult adatai nem tölthetők be.
                </div>
            )}

            <div className={`bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden transition-opacity ${loading ? 'opacity-60' : ''}`}>

                {/* VEZÉRLŐSÁV */}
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
                        {/* KPI SÁV */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-slate-100">
                            <KpiCell label="Bevétel" value={ft(cur.revenue)} cur={cur.revenue} prev={prev.revenue} />
                            <KpiCell label="Eladott jegy" value={`${cur.tickets} db`} cur={cur.tickets} prev={prev.tickets} />
                            <KpiCell label="Foglalás" value={`${cur.bookings} db`} cur={cur.bookings} prev={prev.bookings} />
                            <KpiCell label="Lemondási arány" value={`${cancelRate.toFixed(1)}%`}
                                cur={cancelRate} prev={prevCancelRate} sub={`${cur.cancelled} lemondott`} />
                        </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 lg:divide-x divide-slate-100 border-t border-slate-100">
                                <ScreeningFeature
                                    title="Jelenleg tart" tone="bg-emerald-500 animate-pulse"
                                    items={data.running} empty="Most nem fut vetítés"
                                    onOpen={openDetails}
                                    render={(s) => `${s.roomName} • ${fmtTime(s.startTime)} – ${fmtTime(s.endTime)} • ${leftLabel(s.endTime)}`} />
                                <div className="border-t lg:border-t-0 border-slate-100">
                                    <ScreeningFeature
                                        title="Következő vetítés" tone="bg-blue-600"
                                        items={data.upcoming.slice(0, 1)} empty="Nincs közelgő vetítés"
                                        onOpen={openDetails}
                                        render={(s) => `${s.roomName} • ${fmtTime(s.startTime)} • ${untilLabel(s.startTime)}`} />
                                </div>
                            </div>

                            {/* IDŐSOR + JEGYTÍPUSOK */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 lg:divide-x divide-slate-100 border-t border-slate-100">
                            <div className="lg:col-span-2 px-8 py-8 space-y-5">
                                <div className="flex items-center gap-4">
                                    <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">
                                        {data.days === 1 ? 'Alakulás óránként' : 'Alakulás naponként'}
                                    </h3>
                                    <div className="h-px flex-1 bg-slate-100"></div>
                                    <div className="flex p-1 bg-slate-100 rounded-xl shadow-inner">
                                        {[['revenue', 'Bevétel'], ['tickets', 'Jegyek']].map(([value, label]) => (
                                            <button key={value} type="button" onClick={() => setMetric(value)}
                                                className={`px-4 py-1.5 rounded-lg text-[9px] font-black tracking-widest uppercase transition-all ${metric === value ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {hasSeries ? (
                                    <AreaChart key={metric} data={series} valueKey={metric}
                                        color={metric === 'revenue' ? '#2563eb' : '#10b981'}
                                        format={metric === 'revenue' ? ft : (v) => `${v} db`}
                                        gid={`g-main-${metric}`} />
                                ) : <Empty />}
                            </div>

                            <div className="px-8 py-8 space-y-5 border-t lg:border-t-0 border-slate-100">
                                <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">Jegytípusok</h3>
                                <Donut items={data.ticketTypes} />
                            </div>
                            </div>

                         {/* TERMEK */}
                            <div className="px-8 py-8 space-y-5">
                                <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">Termek</h3>

                                {rooms.length === 0 ? <Empty>Nincs terem</Empty> : (
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="border-b border-slate-100">
                                                <th className="pb-3 text-[9px] font-black text-slate-400 uppercase tracking-widest">Terem</th>
                                                <th className="pb-3 text-[9px] font-black text-slate-400 uppercase tracking-widest">Állapot</th>
                                                <th className="pb-3 text-[9px] font-black text-slate-400 uppercase tracking-widest">Használat</th>
                                                <th className="pb-3 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Székek</th>
                                                <th className="pb-3 text-[9px] font-black text-slate-400 uppercase tracking-widest text-center">Vetítések</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {rooms.map(r => {
                                                const run = data.running.find(s => s.roomName === r.roomName);
                                                const [usage, usageColor] = r.inUse
                                                    ? ['Használatban', 'text-blue-600']
                                                    : r.cleaning
                                                        ? ['Takarítás', 'text-amber-600']
                                                        : ['Szabad', 'text-slate-300'];
                                                return (
                                                    <tr key={r.id}>
                                                        <td className="py-4 pr-3">
                                                            <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight">{r.roomName}</h5>
                                                        </td>
                                                        <td className="py-4 pr-3">
                                                            <span className={`text-[9px] font-black uppercase tracking-widest ${r.isActive ? 'text-emerald-600' : 'text-slate-400'}`}>
                                                                {r.isActive ? 'Aktív' : 'Inaktív'}
                                                            </span>
                                                        </td>
                                                        <td className="py-4 pr-3">
                                                            <span className={`text-[9px] font-black uppercase tracking-widest ${usageColor}`}>{usage}</span>
                                                            {r.inUse && run && (
                                                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1 truncate max-w-[160px]">
                                                                    {run.movieTitle} • {Math.max(0, Math.round((new Date(run.endTime).getTime() - now) / 60000))} perc
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="py-4 text-center">
                                                            <span className="text-sm font-black text-slate-900">{r.seatCount}</span>
                                                            {r.inactiveSeatCount > 0 && (
                                                                <p className="text-[9px] font-bold text-red-400 uppercase tracking-widest">{r.inactiveSeatCount} inaktív</p>
                                                            )}
                                                        </td>
                                                        <td className="py-4 text-center">
                                                            <span className={`text-sm font-black ${r.upcomingScreenings > 0 ? 'text-slate-900' : 'text-slate-300'}`}>{r.upcomingScreenings}</span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                )}
                            </div>

                        {/* KÖZELGŐ VETÍTÉSEK */}
                        <Section title="Közelgő vetítések">
                            {data.upcoming.length === 0 ? <Empty>Nincs közelgő vetítés</Empty> : (
                                <div className="divide-y divide-slate-100">
                                    {data.upcoming.map(s => {
                                        const pct = s.capacity > 0 ? Math.round((s.sold / s.capacity) * 100) : 0;
                                        const start = new Date(s.startTime);
                                        return (
                                            <button key={s.id} type="button" onClick={() => openDetails(s.id)}
                                                className="w-full flex flex-wrap items-center gap-x-6 gap-y-2 py-4 text-left hover:bg-slate-50/60 transition-all rounded-xl px-2 -mx-2">
                                                <div className="w-24 shrink-0">
                                                    <p className="text-sm font-black text-slate-900 leading-tight">
                                                        {start.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })}
                                                    </p>
                                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                                                        {start.toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })}
                                                    </p>
                                                </div>
                                                <div className="flex-1 min-w-[160px]">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight">{s.movieTitle}</h5>
                                                        {!s.published && (
                                                            <span className="text-amber-600 text-[8px] font-black uppercase tracking-widest">Nem publikus</span>
                                                        )}
                                                    </div>
                                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{s.roomName}</p>
                                                </div>
                                                <div className="w-44 shrink-0">
                                                    <div className="flex justify-between mb-1">
                                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{s.sold} / {s.capacity}</span>
                                                        <span className="text-[9px] font-black text-slate-900">{pct}%</span>
                                                    </div>
                                                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                                        <div className={`h-full rounded-full transition-all ${pct >= 90 ? 'bg-amber-500' : 'bg-blue-600'}`} style={{ width: `${Math.min(pct, 100)}%` }}></div>
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </Section>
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