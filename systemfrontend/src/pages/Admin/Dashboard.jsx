
// Statisztikai kártya komponens
const StatCard = ({ title, value, trend, icon, colorClass }) => (
    <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm flex items-center justify-between group hover:shadow-md transition-all">
        <div className="space-y-1">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{title}</p>
            <h4 className="text-2xl font-black text-slate-900">{value}</h4>
            <div className="flex items-center gap-1.5">
                <span className={`text-[10px] font-black uppercase ${trend.includes('+') ? 'text-emerald-500' : 'text-slate-400'}`}>
                    {trend}
                </span>
                <span className="text-[8px] font-bold text-slate-300 uppercase tracking-widest italic">vs előző időszak</span>
            </div>
        </div>
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl ${colorClass.replace('text-', 'bg-').replace('600', '500')} bg-opacity-10 ${colorClass}`}>
            {icon}
        </div>
    </div>
);

function Dashboard() {
    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8 text-left animate-in fade-in slide-in-from-bottom-4 duration-500">

            {/* FEJLÉC */}
            <header className="flex justify-between items-end mb-4">
                <div>
                    <h1 className="text-3xl font-black tracking-tighter text-slate-900 uppercase">
                        Vezérlőpult
                    </h1>
                    <div className="h-1 w-20 bg-blue-600 mt-2"></div>
                </div>
                <div className="text-right hidden sm:block">
                    <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest">
                        {new Date().toLocaleDateString('hu-HU', { weekday: 'long' })}
                    </p>
                    <p className="text-xs font-bold text-slate-400">{new Date().toLocaleDateString('hu-HU')}</p>
                </div>
            </header>

            {/* STATISZTIKA GRID */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Napi Bevétel" value="124.500 Ft" trend="+12.4%" icon="💰" colorClass="text-emerald-600" />
                <StatCard title="Eladott Jegyek" value="84 db" trend="+5.2%" icon="🎟️" colorClass="text-blue-600" />
                <StatCard title="Aktív Nézők" value="12 fő" trend="LIVE" icon="👥" colorClass="text-amber-500" />
                <StatCard title="Kapacitás" value="68%" trend="-2.1%" icon="🏛️" colorClass="text-indigo-600" />
            </div>

            {/* FŐ TARTALOM */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                {/* VETÍTÉSEK */}
                <div className="lg:col-span-2 space-y-4">
                    <div className="flex items-center gap-4">
                        <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">Közelgő kiemelt vetítések</h3>
                        <div className="h-px flex-1 bg-slate-100"></div>
                    </div>

                    <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50/50">
                                <tr>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Film címe</th>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Kezdés</th>
                                    <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Státusz</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {[
                                    { title: "Dune: Part Two", time: "18:30", status: "Várható", statusColor: "bg-emerald-50 text-emerald-600 border-emerald-100" },
                                    { title: "Poor Things", time: "19:15", status: "Betelt", statusColor: "bg-blue-50 text-blue-600 border-blue-100" },
                                    { title: "The Zone of Interest", time: "21:00", status: "Várható", statusColor: "bg-emerald-50 text-emerald-600 border-emerald-100" },
                                ].map((item, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50/50 transition-all group cursor-default">
                                        <td className="p-5">
                                            <h5 className="font-black text-slate-900 text-sm uppercase tracking-tighter leading-tight group-hover:text-blue-600 transition-colors">
                                                {item.title}
                                            </h5>
                                        </td>
                                        <td className="p-5 text-center">
                                            <span className="text-[11px] font-bold text-slate-500">{item.time}</span>
                                        </td>
                                        <td className="p-5 text-right">
                                            <span className={`inline-flex items-center px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${item.statusColor}`}>
                                                {item.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* NAPLÓ */}
                <div className="space-y-4">
                    <div className="flex items-center gap-4">
                        <h3 className="font-black text-xs uppercase tracking-[0.2em] text-slate-400">Rendszernapló</h3>
                        <div className="h-px flex-1 bg-slate-100"></div>
                    </div>

                    <div className="bg-slate-900 rounded-[2.5rem] p-8 shadow-2xl relative overflow-hidden group">
                        <div className="absolute -right-4 -top-4 text-6xl opacity-5 group-hover:scale-110 transition-transform duration-700">⚡</div>
                        <div className="space-y-5 relative z-10">
                            {[
                                { time: "14:20", msg: "Admin belépett a rendszerbe" },
                                { time: "13:45", msg: "Új terem generálva (IMAX 01)" },
                                { time: "12:10", msg: "TMDB szinkronizáció kész" },
                                { time: "11:05", msg: "7 új foglalás rögzítve" }
                            ].map((log, idx) => (
                                <div key={idx} className="flex items-start gap-3 border-l-2 border-slate-800 pl-4 hover:border-blue-500 transition-colors">
                                    <div className="space-y-1">
                                        <p className="text-[11px] font-medium text-slate-400 leading-tight">{log.msg}</p>
                                        <p className="text-[9px] font-black text-slate-600 uppercase tracking-tighter">{log.time}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Dashboard;