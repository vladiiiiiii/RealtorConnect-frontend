import axios from "axios";

export const API_BASE_URL =
  process.env.REACT_APP_API_URL || "http://localhost:5000";

const API = axios.create({
  baseURL: `${API_BASE_URL}/api`,
});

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
export const getApartments = (params = {}) =>
  API.get("/Apartments", { params });

export const getApartmentById = (id) =>
  API.get(`/Apartments/${id}`);

export const getApartmentMarketPrice = (id) =>
  API.get(`/market-price/${id}`);

export const getMyApartments = (completed = null) => {
  const params = {};

  if (completed !== null && completed !== undefined) {
    params.completed = completed;
  }

  return API.get("/Apartments/my-apartments", { params });
};

export const getStatuses = () => API.get("/Apartments/statuses");

export const getRegions = () => API.get("/Apartments/regions");

export const addApartment = (apartment) =>
  API.post("/Apartments", apartment);

export const updateApartment = (id, apartment) =>
  API.put(`/Apartments/${id}`, apartment);

export const deleteApartment = (id) =>
  API.delete(`/Apartments/${id}`);

export const completeApartment = (id) =>
  API.patch(`/Apartments/${id}/complete`, {});

export const reopenApartment = (id) =>
  API.patch(`/Apartments/${id}/reopen`, {});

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
export const getMyClients = (page = 1, pageSize = 10) =>
  API.get("/Clients/my-clients", {
    params: { page, pageSize },
  });

export const checkClientEmail = (email) =>
  API.get("/Clients/check-email", {
    params: { email },
  });

export const createClientByRealtor = (payload) =>
  API.post("/Clients", payload);

export const removeClientFromRealtorList = (clientId) =>
  API.delete(`/Clients/${clientId}/remove-from-realtor`);

export const removeClientFromRealtor = (clientId) =>
  API.delete(`/Clients/${clientId}/remove-from-realtor`);

export const deleteClientFromDatabase = (clientId) =>
  API.delete(`/Clients/${clientId}`);

export const deleteClientCompletely = (clientId) =>
  API.delete(`/Clients/${clientId}`);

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
// REVIEWS
// --------------------
export const getApprovedReviews = (targetType, targetId) =>
  API.get(`/reviews/${targetType}/${targetId}`);

export const getReviewsSummary = (targetType, targetId) =>
  API.get(`/reviews/${targetType}/${targetId}/summary`);

export const getReviewApartments = (targetType, targetId) =>
  API.get(`/reviews/${targetType}/${targetId}/apartments`);

export const createReview = ({
  targetUserType,
  targetUserId,
  rating,
  comment = null,
  dealStatus,
  apartmentId = null,
}) =>
  API.post("/reviews", {
    targetUserType,
    targetUserId,
    rating,
    comment,
    dealStatus,
    apartmentId,
  });

export const updateReview = (
  reviewId,
  {
    rating,
    comment = null,
    dealStatus,
    apartmentId = null,
  }
) =>
  API.put(`/reviews/${reviewId}`, {
    rating,
    comment,
    dealStatus,
    apartmentId,
  });

export const deleteReview = (reviewId) =>
  API.delete(`/reviews/${reviewId}`);

// --------------------
// ADMIN
// --------------------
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

export const adminGetJoinRequests = () =>
  API.get("/Admin/join-requests");

export const adminApproveJoinRequest = (requestId) =>
  API.post(`/Admin/join-requests/${requestId}/approve`, {});

export const adminRejectJoinRequest = (requestId) =>
  API.post(`/Admin/join-requests/${requestId}/reject`, {});

export const adminGetUsers = () =>
  API.get("/Admin/users");

export const adminGetAllApartments = () =>
  API.get("/Admin/apartments");

// --------------------
// ADMIN REVIEWS MODERATION
// --------------------
export const adminGetReviews = (status = "pending") =>
  API.get("/admin/reviews", {
    params: { status },
  });

export const adminApproveReview = (reviewId) =>
  API.post(`/admin/reviews/${reviewId}/approve`, {});

export const adminRejectReview = (reviewId, rejectReason = null) =>
  API.post(`/admin/reviews/${reviewId}/reject`, {
    rejectReason,
  });

export const adminDeleteReview = (reviewId) =>
  API.delete(`/admin/reviews/${reviewId}`);

// --------------------
// DEFAULT EXPORT
// --------------------
export default API;