import axios from 'axios';

const API_URL = 'https://localhost:7221/api/Dashboard';

const dashboardService = {
    get: async (range) => {
        const response = await axios.get(API_URL, { params: { range } });
        return response.data;
    }
};

export default dashboardService;