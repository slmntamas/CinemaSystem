import axios from 'axios';
import { API_BASE_URL } from './apiConfig';

const API_URL = `${API_BASE_URL}/Recommendation`;

const recommendationService = {
    getRecommendations: async (count = 10) => {
        try {
            const response = await axios.get(API_URL, { params: { count } });
            return response.data;
        } catch (error) {
            console.error("Hiba az ajánlások lekérésekor:", error);
            return [];
        }
    }
};

export default recommendationService;