// src/services/api.js
import axios from "axios";

export const API_BASE_URL =
  process.env.REACT_APP_API_URL || "http://localhost:5000";

const API = axios.create({
  baseURL: `${API_BASE_URL}/api`,
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ---------- Auth ----------
export const loginUser = (email, password, role) =>
  API.post("/Auth/login", { email, password, role });

export const adminLogin = (email, password) =>
  API.post("/Auth/admin-login", { email, password });

export const registerUser = (userData, role) => {
  const endpoint =
    role === "Client" ? "/Auth/register-client" : "/Auth/register-realtor";
  return API.post(endpoint, userData);
};

// ---------- Profile ----------
export const getMyProfile = () => API.get("/Profile/me");
export const updateMyProfile = (payload) => API.put("/Profile/me", payload);

export const uploadMyProfilePhoto = (formData) =>
  API.post("/Profile/me/upload-photo", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

// ---------- Public Profiles ----------
export const getPublicRealtorProfile = (id) =>
  API.get(`/PublicProfiles/realtor/${id}`);
export const getPublicClientProfile = (id) =>
  API.get(`/PublicProfiles/client/${id}`);

// ---------- Apartments ----------
export const getApartments = () => API.get("/Apartments");
export const getApartmentById = (id) => API.get(`/Apartments/${id}`);
export const getMyApartments = () => API.get("/Apartments/my-apartments");
export const getStatuses = () => API.get("/Apartments/statuses");

export const addApartment = (apartment) => API.post("/Apartments", apartment);
export const updateApartment = (id, apartment) =>
  API.put(`/Apartments/${id}`, apartment);

export const uploadApartmentPhoto = (id, formData) =>
  API.post(`/Apartments/${id}/upload-photo`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

// ---------- Favorites (Client) ----------
export const isApartmentFavorite = (clientId, apartmentId) =>
  API.get(`/Clients/${clientId}/Favorites/${apartmentId}/is-favorite`);

export const addFavorite = (clientId, apartmentId) =>
  API.post(`/Clients/${clientId}/Favorites/${apartmentId}`, {});

export const removeFavorite = (clientId, apartmentId) =>
  API.delete(`/Clients/${clientId}/Favorites/${apartmentId}`);

export const getMyFavorites = (clientId) =>
  API.get(`/Clients/${clientId}/Favorites`);

// ---------- View history (Client) ----------
// ВАЖНО: эти эндпоинты должны существовать на бэке.
// Если у тебя другие пути — поменяй ТОЛЬКО строки ниже.
export const addApartmentView = (apartmentId) =>
  API.post(`/apartment-views/${apartmentId}`);

export const getViewedApartmentIds = () =>
  API.get(`/apartment-views`);

