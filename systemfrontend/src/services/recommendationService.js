import axios from 'axios';

const API_URL = 'https://localhost:7221/api/Recommendation';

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