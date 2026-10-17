import { useState, useEffect, useCallback } from 'react';
import movieService from '../../services/movieService';
import MovieTable from '../../components/Admin/MovieTable';
import ImportBar from '../../components/Admin/ImportBar';

function AdminPage() {
    const [movies, setMovies] = useState([]);

    const fetchMovies = useCallback(async () => {
        try {
            const data = await movieService.getAllMovies();
            setMovies(data);
        } catch (error) {
            console.error("Hiba a filmek lekérésekor:", error);
        }
    }, []);

    useEffect(() => {
        let isMounted = true;

        const loadData = async () => {
            try {
                const data = await movieService.getAllMovies();
                if (isMounted) {
                    setMovies(data);
                }
            } catch (error) {
                if (isMounted) console.error(error);
            }
        };

        loadData();

        return () => { isMounted = false; };
    }, []);

    const handleImport = async (id) => {
        try {
            await movieService.importMovie(id);
            await fetchMovies();
            alert("Sikeres importálás!");
        } catch (error) {
            console.error("Import hiba:", error);
            alert("Hiba történt!");
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm("Biztosan törlöd ezt a filmet?")) {
            console.log("Törlendő ID:", id);
        }
    };

    return (
        <div style={{ padding: '20px' }}>
            <h1>Adminisztrációs Felület</h1>
            <ImportBar onImport={handleImport} />
            <MovieTable movies={movies} onDelete={handleDelete} />
        </div>
    );
}

export default AdminPage;