const SOURCES = [
    { name: 'TMDB', url: 'https://www.themoviedb.org', role: 'Filmadatok és képek' },
    { name: 'IMDb', url: 'https://www.imdb.com', role: 'Filmazonosítók' },
    { name: 'Qwen3-Embedding-4B', url: 'https://huggingface.co/Qwen/Qwen3-Embedding-4B-GGUF', role: 'Ajánló – beágyazó modell' },
    { name: 'Qwen3-8B', url: 'https://huggingface.co/Qwen/Qwen3-8B-GGUF', role: 'Ajánló – nyelvi modell' },
];

const TMDB_NOTICE = 'This product uses the TMDB API but is not endorsed or certified by TMDB.';

function ExternalSources({ compact = false }) {
    if (compact) {
        return (
            <div className="space-y-1.5">
                <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Külső források</p>
                {SOURCES.map((source) => (
                    <a
                        key={source.name}
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                        title={source.role}
                        className="block text-[10px] font-bold text-slate-400 hover:text-white truncate transition-colors"
                    >
                        {source.name}
                    </a>
                ))}
                <p className="text-[8px] text-slate-600 leading-snug pt-1">{TMDB_NOTICE}</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-x-6 gap-y-1">
                {SOURCES.map((source) => (
                    <a
                        key={source.name}
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] font-bold text-slate-500 hover:text-white uppercase tracking-widest transition-colors"
                    >
                        {source.name} <span className="normal-case font-medium text-slate-600">– {source.role}</span>
                    </a>
                ))}
            </div>
            <p className="text-[10px] text-slate-600">{TMDB_NOTICE}</p>
        </div>
    );
}

export default ExternalSources;