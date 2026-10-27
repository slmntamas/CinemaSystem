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
        const status = error.response?.status;

        if (status === 401 && getToken() && !isAuthCall) {
            localStorage.removeItem(STORAGE_KEY);
            window.location.href = '/login';
        }

        if (status === 403 && error.response?.data?.code === 'suspended' && getToken() && !isAuthCall) {
            localStorage.removeItem(STORAGE_KEY);
            window.location.href = '/login?suspended=1';
        }

        return Promise.reject(error);
    }
);