import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/Dashboard`;

const dashboardService = {
    get: async (range) => {
        const response = await axios.get(API_URL, { params: { range } });
        return response.data;
    }
};

export default dashboardService;