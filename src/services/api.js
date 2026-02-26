// src/services/api.js
import axios from 'axios';

const API = axios.create({
  baseURL: 'http://localhost:5000/api',
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const loginUser = (email, password, role) => {
  return API.post('/Auth/login', { email, password, role });
};

export const adminLogin = (email, password) => {
    return API.post('/Auth/admin-login', { email, password });
  };

export const registerUser = (userData, role) => {
  const endpoint = role === 'Client' ? '/Auth/register-client' : '/Auth/register-realtor';
  return API.post(endpoint, userData); // Отправляем данные без добавления role
};

// Записать просмотр квартиры (client)
export const addApartmentView = (apartmentId) => {
  return API.post(`/apartment-views/${apartmentId}`);
};

// Получить список id просмотренных квартир (client)
export const getViewedApartmentIds = () => {
  return API.get(`/apartment-views`);
};

export default API;