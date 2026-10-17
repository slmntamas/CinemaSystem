import { useState } from 'react';

function ImportBar({ onImport }) {
    const [tmdbId, setTmdbId] = useState('');

    const handleSubmit = () => {
        if (!tmdbId) return alert("Adj meg egy ID-t!");
        onImport(tmdbId);
        setTmdbId('');
    };

    return (
        <div style={{ backgroundColor: '#f8f9fa', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
            <input
                type="number"
                placeholder="TMDB ID (pl. 603)"
                value={tmdbId}
                onChange={(e) => setTmdbId(e.target.value)}
                style={{ padding: '8px', marginRight: '10px' }}
            />
            <button onClick={handleSubmit} style={{ padding: '8px 15px', cursor: 'pointer' }}>
                Film Importálása
            </button>
        </div>
    );
}

export default ImportBar;