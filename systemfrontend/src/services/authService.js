import axios from 'axios';

const API_URL = 'https://localhost:7221/api/Auth';

const authService = {
    login: async (email, password) => {
        const response = await axios.post(`${API_URL}/login`, { email, password });
        return response.data;
    },

    register: async (userName, email, password) => {
        const response = await axios.post(`${API_URL}/register`, { userName, email, password });
        return response.data;
    }
};

export default authService;