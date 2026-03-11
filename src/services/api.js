// src/services/api.js
import axios from "axios";

export const API_BASE_URL =
  process.env.REACT_APP_API_URL || "http://localhost:5000";

const API = axios.create({
  baseURL: `${API_BASE_URL}/api`,
});

// Автоматически подставляем JWT из localStorage
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// --------------------
// AUTH
// --------------------
export const loginUser = (email, password, role) =>
  API.post("/Auth/login", { email, password, role });

export const adminLogin = (email, password) =>
  API.post("/Auth/admin-login", { email, password });

export const registerUser = (userData, role) => {
  const endpoint =
    role === "Client" ? "/Auth/register-client" : "/Auth/register-realtor";
  return API.post(endpoint, userData);
};

// --------------------
// PROFILE (ME)
// --------------------
export const getMyProfile = () => API.get("/Profile/me");

export const updateMyProfile = (payload) =>
  API.put("/Profile/me", payload);

export const uploadMyProfilePhoto = (formData) =>
  API.post("/Profile/me/upload-photo", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const changeMyPassword = (payload) =>
  API.post("/Profile/me/change-password", payload);

// --------------------
// PUBLIC PROFILES
// --------------------
export const getPublicRealtorProfile = (id) =>
  API.get(`/PublicProfiles/realtor/${id}`);

export const getPublicClientProfile = (id) =>
  API.get(`/PublicProfiles/client/${id}`);

// --------------------
// APARTMENTS
// --------------------
export const getApartments = () => API.get("/Apartments");

export const getApartmentById = (id) =>
  API.get(`/Apartments/${id}`);

export const getMyApartments = () =>
  API.get("/Apartments/my-apartments");

export const getStatuses = () =>
  API.get("/Apartments/statuses");

export const addApartment = (apartment) =>
  API.post("/Apartments", apartment);

export const updateApartment = (id, apartment) =>
  API.put(`/Apartments/${id}`, apartment);

export const uploadApartmentPhoto = (id, formData) =>
  API.post(`/Apartments/${id}/upload-photo`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

// --------------------
// FAVORITES (CLIENT)
// --------------------
export const isApartmentFavorite = (clientId, apartmentId) =>
  API.get(`/Clients/${clientId}/Favorites/${apartmentId}/is-favorite`);

export const addFavorite = (clientId, apartmentId) =>
  API.post(`/Clients/${clientId}/Favorites/${apartmentId}`, {});

export const removeFavorite = (clientId, apartmentId) =>
  API.delete(`/Clients/${clientId}/Favorites/${apartmentId}`);

export const getMyFavorites = (clientId) =>
  API.get(`/Clients/${clientId}/Favorites`);

// --------------------
// CLIENTS (REALTOR)
// --------------------

// Получить всех клиентов риэлтора
export const getMyClients = (page = 1, pageSize = 10) =>
  API.get(`/Clients/my-clients?page=${page}&pageSize=${pageSize}`);

// Проверить email клиента
export const checkClientEmail = (email) =>
  API.get(`/Clients/check-email?email=${encodeURIComponent(email)}`);

// Добавить клиента риэлтором
// registerInSystem = true  -> зарегистрировать в системе
// registerInSystem = false -> добавить только в базу клиентов
export const createClientByRealtor = (payload) =>
  API.post("/Clients", payload);

// Убрать клиента из списка риэлтора
export const removeClientFromRealtorList = (clientId) =>
  API.delete(`/Clients/${clientId}/remove-from-realtor`);

// Оставляю старое имя для совместимости
export const removeClientFromRealtor = (clientId) =>
  API.delete(`/Clients/${clientId}/remove-from-realtor`);

// Удалить клиента из базы клиентов
export const deleteClientFromDatabase = (clientId) =>
  API.delete(`/Clients/${clientId}`);

// Старое имя оставлено для совместимости
export const deleteClientCompletely = (clientId) =>
  API.delete(`/Clients/${clientId}`);

// Открыть профиль клиента для риэлтора
export const getClientProfileForRealtor = (clientId) =>
  API.get(`/Clients/${clientId}/profile-for-realtor`);

// --------------------
// VIEW HISTORY (CLIENT)
// --------------------
export const addApartmentView = (apartmentId) =>
  API.post(`/apartment-views/${apartmentId}`);

export const getViewedApartmentIds = () =>
  API.get("/apartment-views");

// --------------------
// REVIEWS (PUBLIC + CREATE)
// --------------------

// GET /api/reviews/client/12  или /api/reviews/realtor/5
export const getApprovedReviews = (targetType, targetId) =>
  API.get(`/reviews/${targetType}/${targetId}`);

// GET /api/reviews/client/12/summary
export const getReviewsSummary = (targetType, targetId) =>
  API.get(`/reviews/${targetType}/${targetId}/summary`);

// POST /api/reviews
export const createReview = (payload) =>
  API.post("/reviews", payload);

// --------------------
// REVIEWS (UPDATE / DELETE)
// --------------------
export const updateReview = (reviewId, payload) =>
  API.put(`/reviews/${reviewId}`, payload);

export const deleteReview = (reviewId) =>
  API.delete(`/reviews/${reviewId}`);

// --------------------
// ADMIN
// --------------------

// groups
export const adminCreateGroup = (payload) =>
  API.post("/Admin/groups", payload);

export const adminGetGroups = () =>
  API.get("/Admin/groups");

export const adminDeleteGroup = (groupId) =>
  API.delete(`/Admin/groups/${groupId}`);

export const adminAddRealtorToGroup = (groupId, realtorId) =>
  API.post(`/Admin/groups/${groupId}/realtors/${realtorId}`, {});

export const adminRemoveRealtorFromGroup = (groupId, realtorId) =>
  API.delete(`/Admin/groups/${groupId}/realtors/${realtorId}`);

export const adminGetRealtorsInGroup = (groupId) =>
  API.get(`/Admin/groups/${groupId}/realtors`);

// join requests
export const adminGetJoinRequests = () =>
  API.get("/Admin/join-requests");

export const adminApproveJoinRequest = (requestId) =>
  API.post(`/Admin/join-requests/${requestId}/approve`, {});

export const adminRejectJoinRequest = (requestId) =>
  API.post(`/Admin/join-requests/${requestId}/reject`, {});

// users
export const adminGetUsers = () =>
  API.get("/Admin/users");

// apartments
export const adminGetAllApartments = () =>
  API.get("/Admin/apartments");

// --------------------
// ADMIN REVIEWS MODERATION
// --------------------
export const adminGetReviews = (status = "pending") =>
  API.get("/admin/reviews", { params: { status } });

export const adminApproveReview = (reviewId) =>
  API.post(`/admin/reviews/${reviewId}/approve`, {});

export const adminRejectReview = (reviewId, rejectReason) =>
  API.post(`/admin/reviews/${reviewId}/reject`, { rejectReason });

// --------------------
// DEFAULT EXPORT
// --------------------
export default API;