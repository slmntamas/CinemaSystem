import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = API_BASE_URL;

const movieService = {
    getAllMovies: async () => {
        try {
            const response = await axios.get(`${API_URL}/Movie`);
            return response.data;
        } catch (error) {
            console.error("Hiba a filmek lekérésekor:", error);
            throw error;
        }
    },

    getMovieById: async (id) => {
        const response = await axios.get(`${API_URL}/Movie/${id}`);
        return response.data;
    },

    searchTmdb: async (query) => {
        const response = await axios.get(`${API_URL}/Movie/tmdb/search?query=${query}`);
        return response.data;
    },

    importMovie: async (tmdbId) => {
        const response = await axios.post(`${API_URL}/Movie/import/${tmdbId}`);
        return response.data;
    },

    getTmdbDetails: async (tmdbId) => {
        const response = await axios.get(`${API_URL}/Movie/tmdb/details/${tmdbId}`);
        return response.data;
    },

    setMovieStatus: async (id, isActive, showStatus) => {
        const response = await axios.patch(`${API_URL}/Movie/${id}/status`, { isActive, showStatus });
        return response.data;
    },
    getSyncPreview: async (id) => {
        const response = await axios.get(`${API_URL}/Movie/${id}/sync-preview`);
        return response.data;
    },

    applySync: async (id, keys) => {
        const response = await axios.post(`${API_URL}/Movie/${id}/sync-apply`, { keys });
        return response.data;
    },
    updateMovie: async (id, data) => {
        const response = await axios.patch(`${API_URL}/Movie/${id}`, data);
        return response.data;
    }
};

export default movieService;