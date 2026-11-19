import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/PricingAdmin`;

const pricingAdminService = {
    get: async () => {
        const response = await axios.get(API_URL);
        return response.data;
    },
    updateBasePrice: async (defaultBasePrice) => {
        const response = await axios.put(`${API_URL}/default-base-price`, { defaultBasePrice });
        return response.data;
    },
    updateDiscounts: async (items) => {
        const response = await axios.put(`${API_URL}/ticket-types`, { items });
        return response.data;
    }
};

export default pricingAdminService;