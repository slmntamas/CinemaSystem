import axios from 'axios';

const API_URL = 'https://localhost:7221/api/Rating';

const ratingService = {
    getAll: async ({ search = '', movieId = null, page = 1, pageSize = 20 } = {}) => {
        const params = { page, pageSize };
        if (search.trim()) params.search = search.trim();
        if (movieId != null) params.movieId = movieId;
        const response = await axios.get(API_URL, { params });
        return response.data;
    },

    getMine: async () => {
        const response = await axios.get(`${API_URL}/mine`);
        return response.data;
    },

    getMineForMovie: async (movieId) => {
        const response = await axios.get(`${API_URL}/movie/${movieId}/mine`);
        return response.data;
    },

    save: async (movieId, score, reviewText) => {
        const response = await axios.put(`${API_URL}/movie/${movieId}`, { score, reviewText });
        return response.data;
    },

    remove: async (movieId) => {
        const response = await axios.delete(`${API_URL}/movie/${movieId}`);
        return response.data;
    }
};

export default ratingService;