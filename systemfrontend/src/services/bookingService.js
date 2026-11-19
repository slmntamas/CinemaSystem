import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/Booking`;

const bookingService = {
    getTicketTypes: async () => {
        const response = await axios.get(`${API_URL}/ticket-types`);
        return response.data;
    },

    checkout: async (screeningId, seats, expectedTotal) => {
        const response = await axios.post(`${API_URL}/screening/${screeningId}/checkout`, { seats, expectedTotal });
        return response.data;
    },

    getMine: async () => {
        const response = await axios.get(`${API_URL}/mine`);
        return response.data;
    },

    cancel: async (bookingId) => {
        const response = await axios.post(`${API_URL}/${bookingId}/cancel`);
        return response.data;
    }
};

export default bookingService;