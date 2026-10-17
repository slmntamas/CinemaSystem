import axios from 'axios';

const STORAGE_KEY = 'cinema_user';

const getToken = () => {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY))?.token || null;
    } catch {
        return null;
    }
};

axios.interceptors.request.use((config) => {
    const token = getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

axios.interceptors.response.use(
    (response) => response,
    (error) => {
        const isAuthCall = (error.config?.url || '').toLowerCase().includes('/auth/');
        if (error.response?.status === 401 && getToken() && !isAuthCall) {
            localStorage.removeItem(STORAGE_KEY);
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);