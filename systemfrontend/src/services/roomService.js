import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/Room`;

const SEAT_API_URL = `${API_BASE_URL}/Seat`;

const roomService = {
    getAllRooms: async () => {
        try {
            const response = await axios.get(API_URL);
            console.log("Sikeres terem lekérés:", response.data);
            return response.data;
        } catch (error) {
            console.error("Hiba a termek lekérésekor:", error);
            return [];
        }
    },

    getRoomById: async (id) => {
        try {
            const response = await axios.get(`${API_URL}/${id}`);
            return response.data;
        } catch (error) {
            console.error(`Hiba a(z) ${id} ID-jú terem lekérésekor:`, error);
            return null;
        }
    },

    createRoom: async (roomData) => {
        try {
            const response = await axios.post(API_URL, roomData);
            return response.data;
        } catch (error) {
            console.error("Hiba a terem létrehozásakor:", error);
            throw error;
        }
    },

    deleteRoom: async (id) => {
        try {
            const response = await axios.delete(`${API_URL}/${id}`);
            return response.data;
        } catch (error) {
            console.error("Hiba a terem törlésekor:", error);
            throw error;
        }
    },

    getSeatsByRoom: async (roomId) => {
        try {
            const response = await axios.get(`${SEAT_API_URL}/room/${roomId}`);
            return response.data;
        } catch (error) {
            console.error("Hiba a székek lekérésekor:", error);
            return [];
        }
    },

    updateSeatType: async (seatId, seatTypeId) => {
        try {
            const response = await axios.put(`${SEAT_API_URL}/${seatId}`, seatTypeId, {
                headers: { 'Content-Type': 'application/json' }
            });
            return response.data;
        } catch (error) {
            console.error("Hiba a szék frissítésekor:", error);
            throw error;
        }
    },

    deleteSeat: async (seatId) => {
        try {
            const response = await axios.delete(`${SEAT_API_URL}/${seatId}`);
            return response.data;
        } catch (error) {
            console.error("Hiba a szék törlésekor:", error);
            throw error;
        }
    },

    addSeat: async (seatData) => {
        try {
            const response = await axios.post(`${SEAT_API_URL}/add-to-grid`, seatData);
            return response.data;
        } catch (error) {
            console.error("Hiba a szék hozzáadásakor:", error);
            throw error;
        }
    },

    getSeatTypes: async () => {
        try {
            const response = await axios.get(`${SEAT_API_URL}/types`);
            return response.data;
        } catch (error) {
            console.error("Hiba a széktípusok lekérésekor:", error);
            return [];
        }
    },
    setRoomActive: async (roomId, isActive) => {
        try {
            const response = await axios.patch(`${API_URL}/${roomId}/active`, isActive, {
                headers: { 'Content-Type': 'application/json' }
            });
            return response.data;
        } catch (error) {
            console.error("Hiba a terem státuszának módosításakor:", error);
            throw error;
        }
    },
    updateCleanupTime: async (roomId, minutes) => {
        try {
            const response = await axios.patch(`${API_URL}/${roomId}/cleanup-time`, minutes, {
                headers: { 'Content-Type': 'application/json' }
            });
            return response.data;
        } catch (error) {
            console.error("Hiba a takarítási idő módosításakor:", error);
            throw error;
        }
    },
    setSeatAvailable: async (seatId, isAvailable) => {
        try {
            const response = await axios.patch(`${SEAT_API_URL}/${seatId}/available`, isAvailable, {
                headers: { 'Content-Type': 'application/json' }
            });
            return response.data;
        } catch (error) {
            console.error("Hiba a szék állapotának módosításakor:", error);
            throw error;
        }
    },

    getDeactivationImpact: async (seatIds) => {
        try {
            const response = await axios.post(`${SEAT_API_URL}/deactivation-impact`, seatIds);
            return response.data;
        } catch (error) {
            console.error("Hiba az inaktiválás hatásának lekérésekor:", error);
            throw error;
        }
    }

};

export default roomService;