import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/Reservation`;

const reservationService = {
    getScreening: async (screeningId) => {
        const response = await axios.get(`${API_URL}/screening/${screeningId}`);
        return response.data;
    },

    hold: async (screeningId, seatIds) => {
        const response = await axios.post(`${API_URL}/screening/${screeningId}/hold`, { seatIds });
        return response.data;
    },

    release: async (screeningId) => {
        const response = await axios.delete(`${API_URL}/screening/${screeningId}/hold`);
        return response.data;
    },
    getActiveHold: async () => {
        const response = await axios.get(`${API_URL}/active-hold`);
        return response.data.active ? response.data : null;
    }
};

export default reservationService;