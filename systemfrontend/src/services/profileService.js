import axios from 'axios';

const API_URL = 'https://localhost:7221/api/Profile';

const profileService = {
    getProfile: async () => {
        const response = await axios.get(API_URL);
        return response.data;
    },

    updateProfile: async (firstName, lastName, birthDate) => {
        const response = await axios.put(API_URL, { firstName, lastName, birthDate });
        return response.data;
    },

    getGenres: async () => {
        const response = await axios.get(`${API_URL}/genres`);
        return response.data;
    },

    updateGenres: async (genreIds) => {
        const response = await axios.put(`${API_URL}/genres`, { genreIds });
        return response.data;
    },

    changePassword: async (currentPassword, newPassword) => {
        const response = await axios.post(`${API_URL}/change-password`, { currentPassword, newPassword });
        return response.data;
    }
};

export default profileService;