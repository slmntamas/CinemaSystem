import axios from 'axios';

const API_URL = 'https://localhost:7221/api/Reservation';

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
    }
};

export default reservationService;