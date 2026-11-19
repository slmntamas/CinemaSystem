import axios from 'axios';

import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/Auth`;

const authService = {
    login: async (email, password) => {
        const response = await axios.post(`${API_URL}/login`, { email, password });
        return response.data;
    },

    register: async (userName, email, password, firstName, lastName, birthDate) => {
        const response = await axios.post(`${API_URL}/register`, { userName, email, password, firstName, lastName, birthDate });
        return response.data;
    }
};

export default authService;