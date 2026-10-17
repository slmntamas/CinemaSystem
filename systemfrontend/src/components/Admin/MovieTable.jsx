function MovieTable({ movies, onDelete }) {
    return (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
                <tr style={{ borderBottom: '2px solid #ddd', textAlign: 'left' }}>
                    <th>Poszter</th>
                    <th>Cím</th>
                    <th>Év</th>
                    <th>Műfajok</th>
                    <th>Műveletek</th>
                </tr>
            </thead>
            <tbody>
                {movies.map(movie => (
                    <tr key={movie.id} style={{ borderBottom: '1px solid #eee' }}>
                        <td><img src={movie.posterUrl} alt={movie.title} style={{ width: '50px' }} /></td>
                        <td><strong>{movie.title}</strong></td>
                        <td>{movie.releaseDate}</td>
                        <td>{movie.genres?.map(g => g.type).join(', ')}</td>
                        <td>
                            <button
                                onClick={() => onDelete(movie.id)}
                                style={{ color: 'red', border: 'none', background: 'none', cursor: 'pointer' }}
                            >
                                Törlés
                            </button>
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

export default MovieTable;