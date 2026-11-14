import axios from 'axios';

const API_URL = 'https://localhost:7221/api/RatingAdmin';

const ratingAdminService = {
    getAll: async ({ search = '', status = 'all', sort = 'created', dir = 'desc', page = 1, pageSize = 20 } = {}) => {
        const params = { page, pageSize, sort, dir };
        if (search.trim()) params.search = search.trim();
        if (status !== 'all') params.status = status;
        const response = await axios.get(API_URL, { params });
        return response.data;
    },

    hide: async (id) => {
        const response = await axios.post(`${API_URL}/${id}/hide`);
        return response.data;
    },

    unhide: async (id) => {
        const response = await axios.post(`${API_URL}/${id}/unhide`);
        return response.data;
    },

    clearText: async (id) => {
        const response = await axios.post(`${API_URL}/${id}/clear-text`);
        return response.data;
    }
};

export default ratingAdminService;