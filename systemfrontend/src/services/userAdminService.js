import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/UserAdmin`;

const userAdminService = {
    getAll: async () => {
        const response = await axios.get(API_URL);
        return response.data;
    },

    getById: async (id) => {
        const response = await axios.get(`${API_URL}/${id}`);
        return response.data;
    },

    suspend: async (id) => {
        const response = await axios.post(`${API_URL}/${id}/suspend`);
        return response.data;
    },

    unsuspend: async (id) => {
        const response = await axios.post(`${API_URL}/${id}/unsuspend`);
        return response.data;
    },

    cancelBooking: async (bookingId) => {
        const response = await axios.post(`${API_URL}/bookings/${bookingId}/cancel`);
        return response.data;
    }
};

export default userAdminService;