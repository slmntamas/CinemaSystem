import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/Screening`;

const screeningService = {
    getAllScreenings: async () => {
        const response = await axios.get(API_URL);
        return response.data;
    },
    createScreening: async (screeningData) => {
        const formattedData = {
            movieId: parseInt(screeningData.movieId),
            roomId: parseInt(screeningData.roomId),
            startTime: screeningData.startTime,
            basePrice: parseFloat(screeningData.basePrice),
            screeningTypeId: parseInt(screeningData.screeningTypeId),
            audioLanguageId: parseInt(screeningData.audioLanguageId),
            subtitleLanguageId: screeningData.subtitleLanguageId ? parseInt(screeningData.subtitleLanguageId) : null
        };

        const response = await axios.post(API_URL, formattedData);
        return response.data;
    },
    deleteScreening: async (id) => {
        const response = await axios.delete(`${API_URL}/${id}`);
        return response.data;
    },
    getScreeningTypes: async () => {
        try {
            const response = await axios.get(`${API_URL}/screening-types`);
            return response.data;
        } catch (error) {
            console.error("Hiba a vetítési típusok lekérésekor:", error);
            return [];
        }
    },
    getLanguages: async () => {
        try {
            const response = await axios.get(`${API_URL}/languages`);
            return response.data;
        } catch (error) {
            console.error("Hiba a nyelvek lekérésekor:", error);
            return [];
        }
    },
    getDefaultBasePrice: async () => {
        try {
            const response = await axios.get(`${API_URL}/default-base-price`);
            return response.data.defaultBasePrice;
        } catch (error) {
            console.error("Hiba az alapár lekérésekor:", error);
            return null;
        }
    },
    getUpcoming: async () => {
        const response = await axios.get(`${API_URL}/upcoming`);
        return response.data;
    },
    getByMovie: async (movieId) => {
        const response = await axios.get(`${API_URL}/movie/${movieId}`);
        return response.data;
    },
    publishScreenings: async (ids) => {
        const response = await axios.post(`${API_URL}/publish`, { ids });
        return response.data;
    },
    unpublishScreenings: async (ids) => {
        const response = await axios.post(`${API_URL}/unpublish`, { ids });
        return response.data;
    },
    deleteScreenings: async (ids) => {
        const response = await axios.post(`${API_URL}/delete`, { ids });
        return response.data;
    },
    unpublishScreening: async (id) => {
        const response = await axios.post(`${API_URL}/${id}/unpublish`);
        return response.data;
    },
    getDetails: async (id) => {
        const response = await axios.get(`${API_URL}/${id}/details`);
        return response.data;
    }
};

export default screeningService;