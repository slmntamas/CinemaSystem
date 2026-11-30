import ExternalSources from './ExternalSources';
function Footer() {

    return (
        <footer className="bg-slate-950 border-t border-white/10">

            <div className="border-t border-white/10">
                <div className="max-w-7xl mx-auto px-8 py-5 flex flex-wrap items-start justify-between gap-4">
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">© {new Date().getFullYear()} Mozi</p>
                    <ExternalSources />
                </div>
            </div>
        </footer>
    );
}

export default Footer;