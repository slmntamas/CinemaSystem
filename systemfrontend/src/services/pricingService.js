import axios from 'axios';

const API_URL = 'https://localhost:7221/api/Pricing';

const pricingService = {
    getPricing: async () => {
        const response = await axios.get(API_URL);
        return response.data;
    }
};

export default pricingService;