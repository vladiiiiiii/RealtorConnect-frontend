import React, { useState, useEffect, useContext, useCallback, useMemo } from "react";
import {
  Container,
  Row,
  Col,
  Nav,
  Image,
  Button,
  Modal,
  Form,
  Alert,
  Card,
  Badge,
  InputGroup,
} from "react-bootstrap";
import { Link } from "react-router-dom";
import { FaStar, FaEye, FaEyeSlash } from "react-icons/fa";
import { toast } from "react-toastify";

import { AuthContext } from "../context/AuthContext";
import {
  API_BASE_URL,
  getMyProfile,
  updateMyProfile,
  uploadMyProfilePhoto,
  changeMyPassword,
  getStatuses,
  getRegions,
  getMyApartments,
  addApartment,
  uploadApartmentPhoto,
  updateApartment,
  completeApartment,
  reopenApartment,
  getApprovedReviews,
  getReviewsSummary,
} from "../services/api";

const normalizeList = (x) => {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  if (x.$values && Array.isArray(x.$values)) return x.$values;
  if (x.data && Array.isArray(x.data)) return x.data;
  if (x.data && x.data.$values && Array.isArray(x.data.$values)) return x.data.$values;
  return [];
};

const normalizeAddressInput = (value) => {
  if (!value) return "";
  return value.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").trim();
};

const validateAddress = (address) => {
  const normalized = normalizeAddressInput(address);

  if (!normalized) return "Введите адрес";
  if (normalized.length < 8) return "Адрес слишком короткий";

  const parts = normalized
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

  if (parts.length < 3) {
    return "Введите адрес в формате: Город, улица, дом";
  }

  const hasHouseNumber = /\d+[а-яА-Яa-zA-Z0-9/-]*$/.test(parts[parts.length - 1]);
  if (!hasHouseNumber) {
    return "В адресе должен быть указан номер дома";
  }

  return "";
};

const clampRating = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(5, n));
};

const toRouteType = (t) => {
  const s = String(t || "").toLowerCase();
  if (s.includes("client")) return "client";
  if (s.includes("realtor")) return "realtor";
  return "";
};

const buildPublicProfileUrl = (authorUserType, authorUserId) => {
  const rt = toRouteType(authorUserType);
  const id = Number(authorUserId);
  if (!rt || !Number.isFinite(id) || id <= 0) return null;
  return `/public/${rt}/${id}`;
};

const getDealStatusLabel = (value) => {
  const v = String(value || "").trim();

  switch (v) {
    case "dealCompleted":
      return "Сделка состоялась";
    case "showingHeld":
      return "Был показ";
    case "noAnswer":
      return "Не отвечает на звонки";
    case "dealFailed":
      return "Сделка не состоялась";
    default:
      return "Статус не указан";
  }
};

const cleanPhone = (phone) => (phone ? phone.replace(/[^0-9+]/g, "") : "");

const validatePhone = (phone) => {
  if (!phone) return null;
  const cleaned = cleanPhone(phone);
  const phoneRegex = /^(?:\+7|8)\d{10}$/;

  if (!phoneRegex.test(cleaned)) {
    return "Пожалуйста, введите корректный российский номер (+79991234567 или 89991234567)";
  }

  return null;
};

const FALLBACK_PROFILE_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="300" height="400">
      <rect width="100%" height="100%" fill="#e5e7eb"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle"
            font-family="Arial" font-size="24" fill="#6b7280">
        Нет фото
      </text>
    </svg>
  `);

const FALLBACK_APARTMENT_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="300" height="200">
      <rect width="100%" height="100%" fill="#e5e7eb"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle"
            font-family="Arial" font-size="20" fill="#6b7280">
        Нет фото
      </text>
    </svg>
  `);

const emptyAptForm = {
  address: "",
  rooms: "",
  area: "",
  price: "",
  description: "",
  statusId: "1",
  floor: "0",
  housingType: "Новостройка",
  regionId: "",
};

const Stars = ({ value = 0, size = 16 }) => {
  const v = clampRating(value);
  const active = Math.round(v);

  return (
    <span style={{ display: "inline-flex", gap: 4, alignItems: "center", userSelect: "none" }}>
      {Array.from({ length: 5 }).map((_, i) => {
        const isOn = i < active;
        return (
          <FaStar
            key={i}
            size={size}
            style={{
              color: isOn ? "#f59e0b" : "#9ca3af",
              opacity: isOn ? 1 : 0.35,
              transform: "translateY(-1px)",
            }}
          />
        );
      })}
    </span>
  );
};

const Profile = () => {
  const { user, setUser } = useContext(AuthContext);

  const [profileData, setProfileData] = useState(null);

  const [myActiveApartments, setMyActiveApartments] = useState([]);
  const [myCompletedApartments, setMyCompletedApartments] = useState([]);
  const [apartmentsTab, setApartmentsTab] = useState("active");
  const [apartmentsLoading, setApartmentsLoading] = useState(false);
  const [apartmentsActionLoadingId, setApartmentsActionLoadingId] = useState(null);

  const [statuses, setStatuses] = useState([]);
  const [regions, setRegions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [myReviewsLoading, setMyReviewsLoading] = useState(false);
  const [myReviewsError, setMyReviewsError] = useState("");
  const [myReviews, setMyReviews] = useState([]);
  const [myReviewsSummary, setMyReviewsSummary] = useState({
    averageRating: 0,
    reviewsCount: 0,
  });

  const [showReviewsModal, setShowReviewsModal] = useState(false);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsFormData, setSettingsFormData] = useState({
    firstName: "",
    lastName: "",
    phone: "",
  });
  const [settingsPhoto, setSettingsPhoto] = useState(null);
  const [settingsError, setSettingsError] = useState("");
  const [formErrors, setFormErrors] = useState({});

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordFormData, setPasswordFormData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });
  const [passwordFormErrors, setPasswordFormErrors] = useState({});

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [addFormData, setAddFormData] = useState({ ...emptyAptForm });
  const [addPhoto, setAddPhoto] = useState(null);
  const [addError, setAddError] = useState("");
  const [addFieldErrors, setAddFieldErrors] = useState({});

  const [showSelectEditModal, setShowSelectEditModal] = useState(false);
  const [selectedApartmentId, setSelectedApartmentId] = useState("");
  const [selectError, setSelectError] = useState("");

  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({ ...emptyAptForm });
  const [editPhoto, setEditPhoto] = useState(null);
  const [editError, setEditError] = useState("");
  const [editFieldErrors, setEditFieldErrors] = useState({});

  const [statusError, setStatusError] = useState("");
  const [regionsError, setRegionsError] = useState("");
  const [apartmentsError, setApartmentsError] = useState("");

  const housingTypes = useMemo(
    () => ["Новостройка", "Вторичное", "Нежилое_помещение"],
    []
  );

  const canManageApartments = useMemo(() => {
    const role = profileData?.role || user?.role || "";
    return role === "Client" || role === "Realtor";
  }, [profileData, user]);

  const photoSrc = useMemo(() => {
    return profileData?.photoUrl
      ? `${API_BASE_URL}${profileData.photoUrl}`
      : FALLBACK_PROFILE_IMAGE;
  }, [profileData]);

  const myTargetType = useMemo(() => {
    const role = profileData?.role || user?.role || "";
    if (role === "Client") return "client";
    if (role === "Realtor") return "realtor";
    return "";
  }, [profileData, user]);

  const myTargetId = useMemo(() => {
    const id = Number(profileData?.id || user?.id);
    return Number.isFinite(id) ? id : 0;
  }, [profileData, user]);

  const passwordsMatch =
    passwordFormData.newPassword &&
    passwordFormData.confirmNewPassword &&
    passwordFormData.newPassword === passwordFormData.confirmNewPassword;

  const passwordsDoNotMatch =
    passwordFormData.newPassword &&
    passwordFormData.confirmNewPassword &&
    passwordFormData.newPassword !== passwordFormData.confirmNewPassword;

  const currentApartmentsList =
    apartmentsTab === "completed" ? myCompletedApartments : myActiveApartments;

  const activeApartmentsOnly = useMemo(
    () => myActiveApartments.filter((apt) => !apt.isCompleted),
    [myActiveApartments]
  );

  const fetchProfileData = useCallback(async () => {
    if (!user) {
      setError("Пользователь не авторизован");
      setLoading(false);
      return;
    }

    try {
      const res = await getMyProfile();
      setProfileData(res.data);

      setSettingsFormData({
        firstName: res.data.firstName || "",
        lastName: res.data.lastName || "",
        phone: res.data.phone || "",
      });

      setError("");
    } catch (err) {
      console.error("Error fetching profile data:", err);
      setError("Не удалось загрузить данные профиля");
    } finally {
      setLoading(false);
    }
  }, [user]);

  const fetchStatuses = useCallback(async () => {
    try {
      const res = await getStatuses();
      const data = normalizeList(res.data);
      setStatuses(Array.isArray(data) ? data : []);
      setStatusError("");
    } catch (err) {
      console.error("Error fetching statuses:", err);
      setStatusError("Не удалось загрузить статусы. Попробуйте позже.");
      setStatuses([]);
    }
  }, []);

  const fetchRegionsData = useCallback(async () => {
    try {
      const res = await getRegions();
      const data = normalizeList(res.data);
      setRegions(Array.isArray(data) ? data : []);
      setRegionsError("");
    } catch (err) {
      console.error("Error fetching regions:", err);
      setRegionsError("Не удалось загрузить регионы. Попробуйте позже.");
      setRegions([]);
    }
  }, []);

  const fetchMyApts = useCallback(async () => {
    try {
      setApartmentsLoading(true);
      setApartmentsError("");

      const [activeRes, completedRes] = await Promise.all([
        getMyApartments(false),
        getMyApartments(true),
      ]);

      setMyActiveApartments(normalizeList(activeRes.data));
      setMyCompletedApartments(normalizeList(completedRes.data));
      setSelectError("");
    } catch (err) {
      console.error("Error fetching my apartments:", err);
      setApartmentsError("Не удалось загрузить ваши квартиры.");
      setSelectError("Не удалось загрузить ваши квартиры.");
      setMyActiveApartments([]);
      setMyCompletedApartments([]);
    } finally {
      setApartmentsLoading(false);
    }
  }, []);

  const fetchMyApprovedReviews = useCallback(async () => {
    if (!myTargetType || !myTargetId) return;

    setMyReviewsLoading(true);
    setMyReviewsError("");

    try {
      const [listRes, summaryRes] = await Promise.all([
        getApprovedReviews(myTargetType, myTargetId),
        getReviewsSummary(myTargetType, myTargetId),
      ]);

      setMyReviews(normalizeList(listRes.data));
      setMyReviewsSummary(summaryRes.data || { averageRating: 0, reviewsCount: 0 });
    } catch (e) {
      console.error("Error fetching my approved reviews:", e);
      setMyReviewsError("Не удалось загрузить отзывы обо мне.");
      setMyReviews([]);
      setMyReviewsSummary({ averageRating: 0, reviewsCount: 0 });
    } finally {
      setMyReviewsLoading(false);
    }
  }, [myTargetType, myTargetId]);

  useEffect(() => {
    fetchProfileData();
    fetchStatuses();
    fetchRegionsData();
    fetchMyApts();
  }, [fetchProfileData, fetchStatuses, fetchRegionsData, fetchMyApts]);

  useEffect(() => {
    if (!profileData) return;
    fetchMyApprovedReviews();
  }, [profileData, fetchMyApprovedReviews]);

  const handleSettingsInputChange = (e) => {
    const { name, value } = e.target;
    setSettingsFormData((prev) => ({ ...prev, [name]: value }));
    setFormErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleSettingsPhotoChange = (e) => {
    setSettingsPhoto(e.target.files?.[0] || null);
  };

  const closeSettingsModal = () => {
    setShowSettingsModal(false);
    setSettingsError("");
    setFormErrors({});
    setSettingsPhoto(null);

    setSettingsFormData({
      firstName: profileData?.firstName || "",
      lastName: profileData?.lastName || "",
      phone: profileData?.phone || "",
    });
  };

  const handleSettingsSubmit = async (e) => {
    e.preventDefault();
    setSettingsError("");
    setFormErrors({});

    const phoneErr = validatePhone(settingsFormData.phone);
    if (phoneErr) {
      setFormErrors({ phone: phoneErr });
      return;
    }

    try {
      const payload = {
        firstName: (settingsFormData.firstName || "").trim(),
        lastName: (settingsFormData.lastName || "").trim(),
        phone: settingsFormData.phone ? cleanPhone(settingsFormData.phone) : null,
      };

      await updateMyProfile(payload);

      if (settingsPhoto) {
        const fd = new FormData();
        fd.append("file", settingsPhoto);
        await uploadMyProfilePhoto(fd);
      }

      await fetchProfileData();

      setUser((prev) =>
        prev
          ? {
              ...prev,
              firstName: payload.firstName,
              lastName: payload.lastName,
              phone: payload.phone,
            }
          : prev
      );

      setShowSettingsModal(false);
      setSettingsPhoto(null);
      toast.success("Профиль обновлён ✅", { position: "top-right" });
    } catch (err) {
      console.error("Error updating profile:", err);
      setSettingsError(
        err.response?.data?.message || err.message || "Ошибка при обновлении профиля"
      );
      toast.error("Не удалось обновить профиль", { position: "top-right" });
    }
  };

  const openPasswordModal = () => {
    setPasswordFormData({
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    });
    setPasswordError("");
    setPasswordSuccess("");
    setPasswordFormErrors({});
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmNewPassword(false);
    setShowPasswordModal(true);
  };

  const closePasswordModal = () => {
    setShowPasswordModal(false);
    setPasswordFormData({
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    });
    setPasswordError("");
    setPasswordSuccess("");
    setPasswordFormErrors({});
    setPasswordLoading(false);
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmNewPassword(false);
  };

  const handlePasswordInputChange = (e) => {
    const { name, value } = e.target;

    setPasswordFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    setPasswordFormErrors((prev) => ({
      ...prev,
      [name]: "",
    }));

    setPasswordError("");
    setPasswordSuccess("");
  };

  const validatePasswordForm = () => {
    const errors = {};
    const { currentPassword, newPassword, confirmNewPassword } = passwordFormData;

    if (!currentPassword.trim()) {
      errors.currentPassword = "Введите текущий пароль";
    }

    if (!newPassword.trim()) {
      errors.newPassword = "Введите новый пароль";
    } else if (newPassword.length < 6) {
      errors.newPassword = "Новый пароль должен содержать минимум 6 символов";
    }

    if (!confirmNewPassword.trim()) {
      errors.confirmNewPassword = "Повторите новый пароль";
    } else if (newPassword !== confirmNewPassword) {
      errors.confirmNewPassword = "Пароли не совпадают";
    }

    if (currentPassword.trim() && newPassword.trim() && currentPassword === newPassword) {
      errors.newPassword = "Новый пароль должен отличаться от текущего";
    }

    return errors;
  };

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    const errors = validatePasswordForm();
    if (Object.keys(errors).length > 0) {
      setPasswordFormErrors(errors);
      return;
    }

    try {
      setPasswordLoading(true);

      await changeMyPassword({
        currentPassword: passwordFormData.currentPassword,
        newPassword: passwordFormData.newPassword,
        confirmNewPassword: passwordFormData.confirmNewPassword,
      });

      setPasswordSuccess("Пароль успешно изменён");
      setPasswordFormErrors({});
      toast.success("Пароль успешно изменён ✅", { position: "top-right" });

      setTimeout(() => {
        closePasswordModal();
      }, 1000);
    } catch (err) {
      console.error("Error changing password:", err);

      const message =
        typeof err?.response?.data === "string"
          ? err.response.data
          : err?.response?.data?.message || "Ошибка при смене пароля";

      if (
        message.toLowerCase().includes("current password is incorrect") ||
        message.toLowerCase().includes("current password") ||
        message.toLowerCase().includes("incorrect")
      ) {
        setPasswordFormErrors((prev) => ({
          ...prev,
          currentPassword: "Введён неверный старый пароль",
        }));
      }

      const finalMessage = message.toLowerCase().includes("current password")
        ? "Введён неверный старый пароль"
        : message;

      setPasswordError(finalMessage);
      toast.error(finalMessage, { position: "top-right" });
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleAddInputChange = (e) => {
    const { name, value } = e.target;
    setAddFormData((prev) => ({
      ...prev,
      [name]: name === "address" ? normalizeAddressInput(value) : value,
    }));

    setAddFieldErrors((prev) => ({
      ...prev,
      [name]: "",
    }));
  };

  const handleAddFileChange = (e) => {
    setAddPhoto(e.target.files?.[0] || null);
  };

  const closeAddModal = () => {
    setShowAddModal(false);
    setAddError("");
    setAddFieldErrors({});
    setAddFormData({ ...emptyAptForm });
    setAddPhoto(null);
  };

  const validateApartmentFields = (formData) => {
    const errors = {};

    const addressError = validateAddress(formData.address);
    if (addressError) errors.address = addressError;

    if (!formData.rooms) errors.rooms = "Введите количество комнат";
    else if (parseInt(formData.rooms, 10) < 1) errors.rooms = "Количество комнат должно быть больше 0";

    if (!formData.area) errors.area = "Введите площадь";
    else if (parseFloat(formData.area) < 0) errors.area = "Площадь не может быть меньше 0";

    if (!formData.price) errors.price = "Введите цену";
    else if (parseFloat(formData.price) <= 0) errors.price = "Цена должна быть больше 0";

    if (formData.floor !== "" && parseInt(formData.floor, 10) < 0) {
      errors.floor = "Этаж не может быть меньше 0";
    }

    if (!formData.housingType) {
      errors.housingType = "Выберите тип жилья";
    }

    if (isNaN(parseInt(formData.statusId, 10))) {
      errors.statusId = "Выберите статус";
    }

    if (isNaN(parseInt(formData.regionId, 10))) {
      errors.regionId = "Выберите регион";
    }

    return errors;
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setAddError("");
    setAddFieldErrors({});

    const errors = validateApartmentFields(addFormData);
    if (Object.keys(errors).length > 0) {
      setAddFieldErrors(errors);
      setAddError("Пожалуйста, исправьте ошибки в форме");
      return;
    }

    try {
      const apartment = {
        address: normalizeAddressInput(addFormData.address),
        rooms: parseInt(addFormData.rooms, 10),
        area: parseFloat(addFormData.area),
        price: parseFloat(addFormData.price),
        description: addFormData.description || null,
        statusId: parseInt(addFormData.statusId, 10) || 1,
        floor: parseInt(addFormData.floor, 10) || 0,
        housingType: addFormData.housingType,
        regionId: parseInt(addFormData.regionId, 10),
      };

      const res = await addApartment(apartment);
      const newApartmentId = res.data?.id;

      if (addPhoto && newApartmentId) {
        const fd = new FormData();
        fd.append("file", addPhoto);
        await uploadApartmentPhoto(newApartmentId, fd);
      }

      await fetchMyApts();
      setApartmentsTab("active");
      closeAddModal();
      toast.success("Квартира добавлена ✅", { position: "top-right" });
    } catch (err) {
      console.error("Error adding apartment:", err);
      setAddError(err.response?.data?.message || "Ошибка при добавлении квартиры");
      toast.error("Не удалось добавить квартиру", { position: "top-right" });
    }
  };

  const handleSelectApartmentChange = (e) => {
    setSelectedApartmentId(e.target.value);
  };

  const closeSelectEditModal = () => {
    setShowSelectEditModal(false);
    setSelectError("");
    setSelectedApartmentId("");
  };

  const openEditFromSelection = (e) => {
    e.preventDefault();
    setSelectError("");

    if (!selectedApartmentId) {
      setSelectError("Пожалуйста, выберите квартиру для редактирования");
      return;
    }

    const apt = activeApartmentsOnly.find((x) => x.id === parseInt(selectedApartmentId, 10));
    if (!apt) {
      setSelectError("Выбранная квартира не найдена");
      return;
    }

    setEditFormData({
      address: apt.address || "",
      rooms: String(apt.rooms ?? ""),
      area: String(apt.area ?? ""),
      price: String(apt.price ?? ""),
      description: apt.description || "",
      statusId: String(apt.statusId ?? 1),
      floor: String(apt.floor ?? 0),
      housingType: apt.housingType || "Новостройка",
      regionId: apt.regionId ? String(apt.regionId) : "",
    });

    setEditPhoto(null);
    setEditError("");
    setEditFieldErrors({});
    setShowSelectEditModal(false);
    setShowEditModal(true);
  };

  const handleEditInputChange = (e) => {
    const { name, value } = e.target;
    setEditFormData((prev) => ({
      ...prev,
      [name]: name === "address" ? normalizeAddressInput(value) : value,
    }));

    setEditFieldErrors((prev) => ({
      ...prev,
      [name]: "",
    }));
  };

  const handleEditFileChange = (e) => {
    setEditPhoto(e.target.files?.[0] || null);
  };

  const closeEditModal = () => {
    setShowEditModal(false);
    setEditError("");
    setEditFieldErrors({});
    setEditPhoto(null);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError("");
    setEditFieldErrors({});

    if (!selectedApartmentId) {
      setEditError("Не выбрана квартира");
      return;
    }

    const errors = validateApartmentFields(editFormData);
    if (Object.keys(errors).length > 0) {
      setEditFieldErrors(errors);
      setEditError("Пожалуйста, исправьте ошибки в форме");
      return;
    }

    try {
      const aptOriginal = activeApartmentsOnly.find((x) => x.id === parseInt(selectedApartmentId, 10));
      if (!aptOriginal) throw new Error("Apartment not found");

      const payload = {
        id: parseInt(selectedApartmentId, 10),
        address: normalizeAddressInput(editFormData.address),
        rooms: parseInt(editFormData.rooms, 10),
        area: parseFloat(editFormData.area),
        price: parseFloat(editFormData.price),
        description: editFormData.description || null,
        statusId: parseInt(editFormData.statusId, 10) || 1,
        floor: parseInt(editFormData.floor, 10) || 0,
        housingType: editFormData.housingType,
        regionId: parseInt(editFormData.regionId, 10),
        realtorId: aptOriginal.realtorId ?? null,
        clientId: aptOriginal.clientId ?? null,
      };

      await updateApartment(selectedApartmentId, payload);

      if (editPhoto) {
        const fd = new FormData();
        fd.append("file", editPhoto);
        await uploadApartmentPhoto(selectedApartmentId, fd);
      }

      await fetchMyApts();
      closeEditModal();
      closeSelectEditModal();
      toast.success("Квартира обновлена ✅", { position: "top-right" });
    } catch (err) {
      console.error("Error editing apartment:", err);
      setEditError(
        err.response?.data?.message || err.message || "Ошибка при редактировании квартиры"
      );
      toast.error("Не удалось обновить квартиру", { position: "top-right" });
    }
  };

  const handleCompleteApartment = async (id) => {
    try {
      setApartmentsActionLoadingId(id);
      setApartmentsError("");
      await completeApartment(id);
      await fetchMyApts();
      setApartmentsTab("active");
      toast.success("Объявление завершено ✅", { position: "top-right" });
    } catch (err) {
      console.error("Error completing apartment:", err);
      setApartmentsError(err.response?.data?.message || "Не удалось завершить объявление");
      toast.error("Не удалось завершить объявление", { position: "top-right" });
    } finally {
      setApartmentsActionLoadingId(null);
    }
  };

  const handleReopenApartment = async (id) => {
    try {
      setApartmentsActionLoadingId(id);
      setApartmentsError("");
      await reopenApartment(id);
      await fetchMyApts();
      setApartmentsTab("completed");
      toast.success("Объявление возвращено в активные ✅", { position: "top-right" });
    } catch (err) {
      console.error("Error reopening apartment:", err);
      setApartmentsError(err.response?.data?.message || "Не удалось вернуть объявление");
      toast.error("Не удалось вернуть объявление", { position: "top-right" });
    } finally {
      setApartmentsActionLoadingId(null);
    }
  };

  if (loading) {
    return (
      <Container className="my-5">
        <p className="text-muted">Загрузка...</p>
      </Container>
    );
  }

  if (error) {
    return (
      <Container className="my-5">
        <Alert variant="danger">{error}</Alert>
      </Container>
    );
  }

  if (!profileData) {
    return (
      <Container className="my-5">
        <Alert variant="warning">Данные профиля отсутствуют</Alert>
      </Container>
    );
  }

  const avg = Number(myReviewsSummary?.averageRating || 0);
  const count = Number(myReviewsSummary?.reviewsCount || 0);

  return (
    <div>
      <Container className="my-4">
        <Nav className="sub-nav" style={{ gap: 10, flexWrap: "wrap" }}>
          <Nav.Link as={Button} onClick={() => setShowSettingsModal(true)} className="sub-nav-link">
            Настройки
          </Nav.Link>

          <Nav.Link as={Link} to="/" className="sub-nav-link">
            Главная
          </Nav.Link>

          {canManageApartments && (
            <>
              <Nav.Link as={Button} onClick={() => setShowAddModal(true)} className="sub-nav-link">
                Добавить квартиру
              </Nav.Link>

              <Nav.Link
                as={Button}
                onClick={() => {
                  setShowSelectEditModal(true);
                  setSelectError("");
                }}
                className="sub-nav-link"
              >
                Изменить квартиру
              </Nav.Link>
            </>
          )}
        </Nav>
      </Container>

      <Container className="my-5 profile-container">
        <Row className="align-items-center g-4">
          <Col md={4} className="text-center">
            <Image
              src={photoSrc}
              alt={`${profileData.firstName} ${profileData.lastName}`}
              className="profile-image"
              style={{ width: 300, height: 400, objectFit: "cover", borderRadius: 12 }}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_PROFILE_IMAGE;
              }}
            />
          </Col>

          <Col md={8}>
            <Card style={{ borderRadius: 14, border: "1px solid #e5e7eb" }}>
              <Card.Body style={{ padding: 18 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <h2 style={{ margin: 0, fontWeight: 800 }}>
                    {profileData.firstName} {profileData.lastName}
                  </h2>
                  <Badge bg="secondary" style={{ borderRadius: 999, padding: "8px 12px" }}>
                    {profileData.role}
                  </Badge>
                </div>

                <div style={{ marginTop: 14, color: "#111827" }}>
                  <p style={{ marginBottom: 8 }}>
                    <strong>ID:</strong> {profileData.id}
                  </p>
                  <p style={{ marginBottom: 8 }}>
                    <strong>Номер телефона:</strong> {profileData.phone || "—"}
                  </p>
                  <p style={{ marginBottom: 0 }}>
                    <strong>Почта:</strong> {profileData.email}
                  </p>
                </div>

                <div
                  style={{
                    marginTop: 18,
                    padding: 14,
                    borderRadius: 12,
                    border: "1px solid #e5e7eb",
                    background: "#f8fafc",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div style={{ color: "#6b7280", fontSize: 13, marginBottom: 6 }}>
                      Отзывы обо мне
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        flexWrap: "wrap",
                      }}
                    >
                      <Stars value={avg} size={18} />
                      <div style={{ fontWeight: 900, color: "#111827" }}>
                        {avg.toFixed(2)}
                      </div>
                      <div style={{ color: "#6b7280" }}>({count} шт.)</div>
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <Button
                      variant="outline-secondary"
                      onClick={fetchMyApprovedReviews}
                      style={{ borderRadius: 10, fontWeight: 800 }}
                    >
                      Обновить
                    </Button>

                    <Button
                      variant="dark"
                      onClick={() => setShowReviewsModal(true)}
                      style={{ borderRadius: 10, fontWeight: 800 }}
                    >
                      Открыть
                    </Button>
                  </div>
                </div>

                <div style={{ marginTop: 16, color: "#6b7280", fontSize: 12 }}>
                  Email редактировать нельзя (пока).
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>

        {canManageApartments && (
          <div style={{ marginTop: 18 }}>
            <Card style={{ borderRadius: 14, border: "1px solid #e5e7eb" }}>
              <Card.Body style={{ padding: 18 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    flexWrap: "wrap",
                    marginBottom: 16,
                  }}
                >
                  <div style={{ fontWeight: 900, fontSize: 18, color: "#111827" }}>
                    Мои объявления
                  </div>

                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className={apartmentsTab === "active" ? "switch-btn active" : "switch-btn"}
                      onClick={() => setApartmentsTab("active")}
                    >
                      Активные
                    </button>

                    <button
                      type="button"
                      className={apartmentsTab === "completed" ? "switch-btn active" : "switch-btn"}
                      onClick={() => setApartmentsTab("completed")}
                    >
                      Завершённые
                    </button>
                  </div>
                </div>

                {apartmentsError && <Alert variant="warning">{apartmentsError}</Alert>}

                {apartmentsLoading ? (
                  <p className="text-muted mb-0">Загрузка объявлений...</p>
                ) : currentApartmentsList.length > 0 ? (
                  <Row>
                    {currentApartmentsList.map((apt) => (
                      <Col key={apt.id} xs={12} md={6} xl={4} className="mb-4">
                        <Link to={`/apartments/${apt.id}`} className="card-link">
                          <Card
                            className={`apartments-card ${apt.isCompleted ? "completed-card" : ""}`}
                            style={{ height: "100%" }}
                          >
                            {apt.isCompleted && (
                              <div className="completed-badge">ЗАВЕРШЕНО</div>
                            )}

                            <Card.Img
                              variant="top"
                              src={
                                apt.photoUrl
                                  ? `${API_BASE_URL}${apt.photoUrl}`
                                  : FALLBACK_APARTMENT_IMAGE
                              }
                              alt={apt.address}
                              style={{ height: 220, objectFit: "cover" }}
                              onError={(e) => {
                                e.currentTarget.src = FALLBACK_APARTMENT_IMAGE;
                              }}
                            />

                            <Card.Body className="d-flex flex-column">
                              <Card.Title style={{ fontWeight: 800, fontSize: 18 }}>
                                {apt.rooms}-комнатная квартира
                              </Card.Title>

                              <Card.Text style={{ color: "#374151" }}>
                                Регион: {apt.region?.name || "Не указан"}
                                <br />
                                Площадь: {apt.area} м²
                                <br />
                                Этаж: {apt.floor}
                                <br />
                                Тип жилья: {String(apt.housingType).replaceAll("_", " ")}
                                <br />
                                Цена: {Number(apt.price || 0).toLocaleString()} ₽
                                <br />
                                Адрес: {apt.address}
                                <br />
                                Статус видимости: {apt.status?.name || "Неизвестно"}
                                {apt.completedAtUtc && (
                                  <>
                                    <br />
                                    Завершено: {new Date(apt.completedAtUtc).toLocaleDateString()}
                                  </>
                                )}
                              </Card.Text>

                              <div className="d-flex gap-2 flex-wrap mt-auto">
                                {!apt.isCompleted && (
                                  <>
                                    <Button
                                      variant="primary"
                                      size="sm"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        setSelectedApartmentId(String(apt.id));
                                        setEditFormData({
                                          address: apt.address || "",
                                          rooms: String(apt.rooms ?? ""),
                                          area: String(apt.area ?? ""),
                                          price: String(apt.price ?? ""),
                                          description: apt.description || "",
                                          statusId: String(apt.statusId ?? 1),
                                          floor: String(apt.floor ?? 0),
                                          housingType: apt.housingType || "Новостройка",
                                          regionId: apt.regionId ? String(apt.regionId) : "",
                                        });
                                        setEditPhoto(null);
                                        setEditError("");
                                        setEditFieldErrors({});
                                        setShowEditModal(true);
                                      }}
                                    >
                                      Редактировать
                                    </Button>

                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      disabled={apartmentsActionLoadingId === apt.id}
                                      onClick={(e) => {
                                        e.preventDefault();
                                        handleCompleteApartment(apt.id);
                                      }}
                                    >
                                      Завершить
                                    </Button>
                                  </>
                                )}

                                {apt.isCompleted && (
                                  <Button
                                    variant="outline-secondary"
                                    size="sm"
                                    disabled={apartmentsActionLoadingId === apt.id}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      handleReopenApartment(apt.id);
                                    }}
                                  >
                                    Вернуть в активные
                                  </Button>
                                )}
                              </div>
                            </Card.Body>
                          </Card>
                        </Link>
                      </Col>
                    ))}
                  </Row>
                ) : (
                  <p className="text-muted mb-0">
                    {apartmentsTab === "completed"
                      ? "У вас пока нет завершённых объявлений."
                      : "У вас пока нет активных объявлений."}
                  </p>
                )}
              </Card.Body>
            </Card>
          </div>
        )}
      </Container>

      <Modal
        show={showReviewsModal}
        onHide={() => setShowReviewsModal(false)}
        centered
        size="lg"
        backdrop="static"
      >
        <Modal.Header closeButton>
          <Modal.Title style={{ fontWeight: 800 }}>Отзывы обо мне</Modal.Title>
        </Modal.Header>

        <Modal.Body style={{ background: "#f8fafc" }}>
          <Card style={{ borderRadius: 12, border: "1px solid #e5e7eb", marginBottom: 12 }}>
            <Card.Body
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div>
                <div style={{ color: "#6b7280", fontSize: 13 }}>Средний рейтинг</div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 6 }}>
                  <Stars value={avg} size={18} />
                  <div style={{ fontWeight: 800, fontSize: 18 }}>{avg.toFixed(2)}</div>
                  <div style={{ color: "#6b7280" }}>({count} шт.)</div>
                </div>
              </div>

              <Button
                variant="outline-secondary"
                onClick={fetchMyApprovedReviews}
                style={{ borderRadius: 10, fontWeight: 700, height: "fit-content" }}
              >
                Обновить
              </Button>
            </Card.Body>
          </Card>

          {myReviewsError && <Alert variant="warning">{myReviewsError}</Alert>}

          {myReviewsLoading ? (
            <p className="text-muted" style={{ marginBottom: 0 }}>
              Загрузка отзывов...
            </p>
          ) : myReviews.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {myReviews.map((rv) => {
                const authorName =
                  rv?.authorName || rv?.authorDisplayName || "Пользователь";
                const authorPhotoRel =
                  rv?.authorPhotoUrl || rv?.authorPhotoURL || rv?.authorPhoto || null;
                const authorPhoto = authorPhotoRel
                  ? `${API_BASE_URL}${authorPhotoRel}`
                  : FALLBACK_PROFILE_IMAGE;

                const authorProfileUrl = buildPublicProfileUrl(
                  rv?.authorUserType,
                  rv?.authorUserId
                );

                return (
                  <Card key={rv.id} style={{ borderRadius: 12, border: "1px solid #e5e7eb" }}>
                    <Card.Body>
                      <div style={{ display: "flex", gap: 12 }}>
                        {authorProfileUrl ? (
                          <Link to={authorProfileUrl} style={{ textDecoration: "none" }}>
                            <img
                              src={authorPhoto}
                              alt={authorName}
                              style={{
                                width: 48,
                                height: 48,
                                borderRadius: 999,
                                objectFit: "cover",
                                border: "1px solid #e5e7eb",
                                background: "#fff",
                              }}
                              onError={(e) => {
                                e.currentTarget.src = FALLBACK_PROFILE_IMAGE;
                              }}
                            />
                          </Link>
                        ) : (
                          <img
                            src={authorPhoto}
                            alt={authorName}
                            style={{
                              width: 48,
                              height: 48,
                              borderRadius: 999,
                              objectFit: "cover",
                              border: "1px solid #e5e7eb",
                              background: "#fff",
                            }}
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_PROFILE_IMAGE;
                            }}
                          />
                        )}

                        <div style={{ flex: 1 }}>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              gap: 12,
                              flexWrap: "wrap",
                            }}
                          >
                            {authorProfileUrl ? (
                              <Link
                                to={authorProfileUrl}
                                style={{
                                  fontWeight: 900,
                                  color: "#111827",
                                  textDecoration: "none",
                                }}
                                onMouseEnter={(e) =>
                                  (e.currentTarget.style.textDecoration = "underline")
                                }
                                onMouseLeave={(e) =>
                                  (e.currentTarget.style.textDecoration = "none")
                                }
                                onClick={() => setShowReviewsModal(false)}
                              >
                                {authorName}
                              </Link>
                            ) : (
                              <div style={{ fontWeight: 900 }}>{authorName}</div>
                            )}

                            <div style={{ color: "#6b7280", fontSize: 13 }}>
                              {rv.createdAtUtc
                                ? new Date(rv.createdAtUtc).toLocaleString()
                                : ""}
                            </div>
                          </div>

                          <div
                            style={{
                              marginTop: 6,
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <Stars value={rv.rating} size={15} />
                            <div style={{ fontWeight: 900 }}>{rv.rating}/5</div>
                          </div>

                          <div style={{ marginTop: 6, fontSize: 13, color: "#6b7280" }}>
                            {getDealStatusLabel(rv.dealStatus)}
                            {rv.apartmentAddress ? ` • ${rv.apartmentAddress}` : ""}
                          </div>

                          {rv.comment && (
                            <div style={{ marginTop: 8, color: "#111827" }}>
                              {rv.comment}
                            </div>
                          )}
                        </div>
                      </div>
                    </Card.Body>
                  </Card>
                );
              })}
            </div>
          ) : (
            <p className="text-muted" style={{ marginBottom: 0 }}>
              Одобренных отзывов пока нет.
            </p>
          )}
        </Modal.Body>

        <Modal.Footer>
          <Button
            variant="secondary"
            onClick={() => setShowReviewsModal(false)}
            style={{ borderRadius: 10, fontWeight: 700 }}
          >
            Закрыть
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal
        show={showSettingsModal}
        onHide={closeSettingsModal}
        centered
        backdrop="static"
        dialogClassName="compact-modal"
      >
        <Modal.Header closeButton>
          <Modal.Title style={{ fontWeight: 800 }}>Настройки профиля</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {settingsError && <Alert variant="warning">{settingsError}</Alert>}

          <Form onSubmit={handleSettingsSubmit}>
            <Form.Group className="mb-3" controlId="formFirstName">
              <Form.Label>Имя</Form.Label>
              <Form.Control
                className="modal-input"
                type="text"
                name="firstName"
                value={settingsFormData.firstName}
                onChange={handleSettingsInputChange}
                placeholder="Введите имя"
                isInvalid={!!formErrors.firstName}
                required
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.firstName}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formLastName">
              <Form.Label>Фамилия</Form.Label>
              <Form.Control
                className="modal-input"
                type="text"
                name="lastName"
                value={settingsFormData.lastName}
                onChange={handleSettingsInputChange}
                placeholder="Введите фамилию"
                isInvalid={!!formErrors.lastName}
                required
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.lastName}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formEmail">
              <Form.Label>Email</Form.Label>
              <Form.Control className="modal-input" type="email" value={profileData.email} disabled />
              <Form.Text className="modal-hint">
                Email пока нельзя менять через этот экран.
              </Form.Text>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPhone">
              <Form.Label>Номер телефона</Form.Label>
              <Form.Control
                className="modal-input"
                type="text"
                name="phone"
                value={settingsFormData.phone}
                onChange={handleSettingsInputChange}
                placeholder="Например +79991234567"
                isInvalid={!!formErrors.phone}
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.phone}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPhoto">
              <Form.Label>Фотография</Form.Label>
              <Form.Control
                className="modal-input"
                type="file"
                name="photo"
                onChange={handleSettingsPhotoChange}
                accept="image/*"
              />
            </Form.Group>

            <div className="modal-actions">
              <Button variant="primary" type="submit">
                Сохранить
              </Button>

              <Button variant="outline-dark" type="button" onClick={openPasswordModal}>
                Сменить пароль
              </Button>

              <Button variant="outline-secondary" onClick={closeSettingsModal}>
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal
        show={showPasswordModal}
        onHide={closePasswordModal}
        centered
        backdrop="static"
        dialogClassName="password-modal"
      >
        <Modal.Header closeButton>
          <Modal.Title style={{ fontWeight: 800 }}>Смена пароля</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {passwordError && <Alert variant="danger">{passwordError}</Alert>}
          {passwordSuccess && <Alert variant="success">{passwordSuccess}</Alert>}

          <Form onSubmit={handleChangePasswordSubmit}>
            <Form.Group className="mb-3" controlId="currentPassword">
              <Form.Label>Старый пароль</Form.Label>
              <InputGroup>
                <Form.Control
                  className="modal-input"
                  type={showCurrentPassword ? "text" : "password"}
                  name="currentPassword"
                  value={passwordFormData.currentPassword}
                  onChange={handlePasswordInputChange}
                  placeholder="Введите текущий пароль"
                  isInvalid={!!passwordFormErrors.currentPassword}
                  required
                />
                <Button
                  variant="outline-secondary"
                  type="button"
                  onClick={() => setShowCurrentPassword((prev) => !prev)}
                >
                  {showCurrentPassword ? <FaEyeSlash /> : <FaEye />}
                </Button>
              </InputGroup>
              {passwordFormErrors.currentPassword && (
                <div className="text-danger mt-1" style={{ fontSize: "0.9rem" }}>
                  {passwordFormErrors.currentPassword}
                </div>
              )}
            </Form.Group>

            <Form.Group className="mb-3" controlId="newPassword">
              <Form.Label>Новый пароль</Form.Label>
              <InputGroup>
                <Form.Control
                  className="modal-input"
                  type={showNewPassword ? "text" : "password"}
                  name="newPassword"
                  value={passwordFormData.newPassword}
                  onChange={handlePasswordInputChange}
                  placeholder="Введите новый пароль"
                  isInvalid={!!passwordFormErrors.newPassword}
                  required
                />
                <Button
                  variant="outline-secondary"
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                >
                  {showNewPassword ? <FaEyeSlash /> : <FaEye />}
                </Button>
              </InputGroup>
              <Form.Text className="modal-hint">Минимум 6 символов.</Form.Text>
              {passwordFormErrors.newPassword && (
                <div className="text-danger mt-1" style={{ fontSize: "0.9rem" }}>
                  {passwordFormErrors.newPassword}
                </div>
              )}
            </Form.Group>

            <Form.Group className="mb-3" controlId="confirmNewPassword">
              <Form.Label>Повторите новый пароль</Form.Label>
              <InputGroup>
                <Form.Control
                  className="modal-input"
                  type={showConfirmNewPassword ? "text" : "password"}
                  name="confirmNewPassword"
                  value={passwordFormData.confirmNewPassword}
                  onChange={handlePasswordInputChange}
                  placeholder="Повторите новый пароль"
                  isInvalid={
                    !!passwordFormErrors.confirmNewPassword || !!passwordsDoNotMatch
                  }
                  isValid={!!passwordsMatch && !passwordFormErrors.confirmNewPassword}
                  required
                />
                <Button
                  variant="outline-secondary"
                  type="button"
                  onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                >
                  {showConfirmNewPassword ? <FaEyeSlash /> : <FaEye />}
                </Button>
              </InputGroup>

              {passwordFormErrors.confirmNewPassword && (
                <div className="text-danger mt-1" style={{ fontSize: "0.9rem" }}>
                  {passwordFormErrors.confirmNewPassword}
                </div>
              )}

              {passwordsDoNotMatch && !passwordFormErrors.confirmNewPassword && (
                <div className="text-danger mt-1" style={{ fontSize: "0.9rem" }}>
                  Пароли не совпадают
                </div>
              )}

              {passwordsMatch && (
                <div className="text-success mt-1" style={{ fontSize: "0.9rem" }}>
                  Пароли совпадают
                </div>
              )}
            </Form.Group>

            <div className="modal-actions">
              <Button variant="primary" type="submit" disabled={passwordLoading || passwordsDoNotMatch}>
                {passwordLoading ? "Сохранение..." : "Сменить пароль"}
              </Button>

              <Button
                variant="outline-secondary"
                type="button"
                onClick={closePasswordModal}
                disabled={passwordLoading}
              >
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal
        show={showAddModal}
        onHide={closeAddModal}
        centered
        backdrop="static"
        dialogClassName="compact-modal"
      >
        <Modal.Header closeButton>
          <Modal.Title style={{ fontWeight: 800 }}>Добавить квартиру</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {addError && <Alert variant="danger">{addError}</Alert>}
          {statusError && <Alert variant="danger">{statusError}</Alert>}
          {regionsError && <Alert variant="danger">{regionsError}</Alert>}

          <Form onSubmit={handleAddSubmit}>
            <Form.Group className="mb-3" controlId="addRegionId">
              <Form.Label>Регион *</Form.Label>
              <Form.Select
                className="modal-select"
                name="regionId"
                value={addFormData.regionId}
                onChange={handleAddInputChange}
                isInvalid={!!addFieldErrors.regionId}
                required
              >
                <option value="">Выберите регион</option>
                {regions.map((region) => (
                  <option key={region.id} value={region.id}>
                    {region.name}
                  </option>
                ))}
              </Form.Select>
              <Form.Control.Feedback type="invalid">
                {addFieldErrors.regionId}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="addAddress">
              <Form.Label>Адрес *</Form.Label>
              <Form.Control
                className="modal-input"
                type="text"
                name="address"
                value={addFormData.address}
                onChange={handleAddInputChange}
                placeholder="Например: Челябинск, Университетская набережная, 99"
                isInvalid={!!addFieldErrors.address}
                required
              />
              <Form.Control.Feedback type="invalid">
                {addFieldErrors.address}
              </Form.Control.Feedback>
              <Form.Text className="modal-hint">
                Формат: Город, улица, дом
              </Form.Text>
            </Form.Group>

            <Row className="g-3">
              <Col md={4}>
                <Form.Group className="mb-3" controlId="addRooms">
                  <Form.Label>Комнаты *</Form.Label>
                  <Form.Control
                    className="modal-input"
                    type="number"
                    name="rooms"
                    value={addFormData.rooms}
                    onChange={handleAddInputChange}
                    min="1"
                    isInvalid={!!addFieldErrors.rooms}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {addFieldErrors.rooms}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>

              <Col md={4}>
                <Form.Group className="mb-3" controlId="addArea">
                  <Form.Label>Площадь *</Form.Label>
                  <Form.Control
                    className="modal-input"
                    type="number"
                    step="0.1"
                    name="area"
                    value={addFormData.area}
                    onChange={handleAddInputChange}
                    min="0"
                    isInvalid={!!addFieldErrors.area}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {addFieldErrors.area}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>

              <Col md={4}>
                <Form.Group className="mb-3" controlId="addPrice">
                  <Form.Label>Цена *</Form.Label>
                  <Form.Control
                    className="modal-input"
                    type="number"
                    step="0.01"
                    name="price"
                    value={addFormData.price}
                    onChange={handleAddInputChange}
                    min="1"
                    isInvalid={!!addFieldErrors.price}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {addFieldErrors.price}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>

            <Row className="g-3">
              <Col md={4}>
                <Form.Group className="mb-3" controlId="addFloor">
                  <Form.Label>Этаж</Form.Label>
                  <Form.Control
                    className="modal-input"
                    type="number"
                    name="floor"
                    value={addFormData.floor}
                    onChange={handleAddInputChange}
                    min="0"
                    isInvalid={!!addFieldErrors.floor}
                  />
                  <Form.Control.Feedback type="invalid">
                    {addFieldErrors.floor}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>

              <Col md={8}>
                <Form.Group className="mb-3" controlId="addHousingType">
                  <Form.Label>Тип жилья</Form.Label>
                  <Form.Select
                    className="modal-select"
                    name="housingType"
                    value={addFormData.housingType}
                    onChange={handleAddInputChange}
                    isInvalid={!!addFieldErrors.housingType}
                  >
                    {housingTypes.map((t) => (
                      <option key={t} value={t}>
                        {t.replace("_", " ")}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Control.Feedback type="invalid">
                    {addFieldErrors.housingType}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3" controlId="addDesc">
              <Form.Label>Описание</Form.Label>
              <Form.Control
                className="modal-input"
                as="textarea"
                rows={3}
                name="description"
                value={addFormData.description}
                onChange={handleAddInputChange}
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="addStatus">
              <Form.Label>Статус</Form.Label>
              <Form.Select
                className="modal-select"
                name="statusId"
                value={addFormData.statusId}
                onChange={handleAddInputChange}
                isInvalid={!!addFieldErrors.statusId}
                required
              >
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Form.Select>
              <Form.Control.Feedback type="invalid">
                {addFieldErrors.statusId}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="addPhoto">
              <Form.Label>Фото</Form.Label>
              <Form.Control
                className="modal-input"
                type="file"
                onChange={handleAddFileChange}
                accept="image/*"
              />
            </Form.Group>

            <div className="modal-actions">
              <Button
                variant="primary"
                type="submit"
                disabled={statuses.length === 0 || regions.length === 0}
              >
                Добавить
              </Button>
              <Button variant="outline-secondary" onClick={closeAddModal}>
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal
        show={showSelectEditModal}
        onHide={closeSelectEditModal}
        centered
        backdrop="static"
        dialogClassName="small-modal"
      >
        <Modal.Header closeButton>
          <Modal.Title style={{ fontWeight: 800 }}>Выберите квартиру</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {selectError && <Alert variant="danger">{selectError}</Alert>}

          <Form onSubmit={openEditFromSelection}>
            <Form.Group className="mb-3" controlId="selectApartment">
              <Form.Label>Квартира *</Form.Label>
              <Form.Select
                className="modal-select"
                value={selectedApartmentId || ""}
                onChange={handleSelectApartmentChange}
                required
              >
                <option value="">Выберите квартиру</option>
                {activeApartmentsOnly.map((apt) => (
                  <option key={apt.id} value={apt.id}>
                    {apt.address} (ID: {apt.id})
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <div className="modal-actions">
              <Button variant="primary" type="submit">
                Редактировать
              </Button>
              <Button variant="outline-secondary" onClick={closeSelectEditModal}>
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal
        show={showEditModal}
        onHide={closeEditModal}
        centered
        backdrop="static"
        dialogClassName="compact-modal"
      >
        <Modal.Header closeButton>
          <Modal.Title style={{ fontWeight: 800 }}>Редактировать квартиру</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {editError && <Alert variant="danger">{editError}</Alert>}
          {statusError && <Alert variant="danger">{statusError}</Alert>}
          {regionsError && <Alert variant="danger">{regionsError}</Alert>}

          <Form onSubmit={handleEditSubmit}>
            <Form.Group className="mb-3" controlId="editRegionId">
              <Form.Label>Регион *</Form.Label>
              <Form.Select
                className="modal-select"
                name="regionId"
                value={editFormData.regionId}
                onChange={handleEditInputChange}
                isInvalid={!!editFieldErrors.regionId}
                required
              >
                <option value="">Выберите регион</option>
                {regions.map((region) => (
                  <option key={region.id} value={region.id}>
                    {region.name}
                  </option>
                ))}
              </Form.Select>
              <Form.Control.Feedback type="invalid">
                {editFieldErrors.regionId}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="editAddress">
              <Form.Label>Адрес *</Form.Label>
              <Form.Control
                className="modal-input"
                type="text"
                name="address"
                value={editFormData.address}
                onChange={handleEditInputChange}
                placeholder="Например: Челябинск, Университетская набережная, 99"
                isInvalid={!!editFieldErrors.address}
                required
              />
              <Form.Control.Feedback type="invalid">
                {editFieldErrors.address}
              </Form.Control.Feedback>
              <Form.Text className="modal-hint">
                Формат: Город, улица, дом
              </Form.Text>
            </Form.Group>

            <Row className="g-3">
              <Col md={4}>
                <Form.Group className="mb-3" controlId="editRooms">
                  <Form.Label>Комнаты *</Form.Label>
                  <Form.Control
                    className="modal-input"
                    type="number"
                    name="rooms"
                    value={editFormData.rooms}
                    onChange={handleEditInputChange}
                    min="1"
                    isInvalid={!!editFieldErrors.rooms}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {editFieldErrors.rooms}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>

              <Col md={4}>
                <Form.Group className="mb-3" controlId="editArea">
                  <Form.Label>Площадь *</Form.Label>
                  <Form.Control
                    className="modal-input"
                    type="number"
                    step="0.1"
                    name="area"
                    value={editFormData.area}
                    onChange={handleEditInputChange}
                    min="0"
                    isInvalid={!!editFieldErrors.area}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {editFieldErrors.area}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>

              <Col md={4}>
                <Form.Group className="mb-3" controlId="editPrice">
                  <Form.Label>Цена *</Form.Label>
                  <Form.Control
                    className="modal-input"
                    type="number"
                    step="0.01"
                    name="price"
                    value={editFormData.price}
                    onChange={handleEditInputChange}
                    min="1"
                    isInvalid={!!editFieldErrors.price}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {editFieldErrors.price}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>

            <Row className="g-3">
              <Col md={4}>
                <Form.Group className="mb-3" controlId="editFloor">
                  <Form.Label>Этаж</Form.Label>
                  <Form.Control
                    className="modal-input"
                    type="number"
                    name="floor"
                    value={editFormData.floor}
                    onChange={handleEditInputChange}
                    min="0"
                    isInvalid={!!editFieldErrors.floor}
                  />
                  <Form.Control.Feedback type="invalid">
                    {editFieldErrors.floor}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>

              <Col md={8}>
                <Form.Group className="mb-3" controlId="editHousingType">
                  <Form.Label>Тип жилья</Form.Label>
                  <Form.Select
                    className="modal-select"
                    name="housingType"
                    value={editFormData.housingType}
                    onChange={handleEditInputChange}
                    isInvalid={!!editFieldErrors.housingType}
                  >
                    {housingTypes.map((t) => (
                      <option key={t} value={t}>
                        {t.replace("_", " ")}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Control.Feedback type="invalid">
                    {editFieldErrors.housingType}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3" controlId="editDesc">
              <Form.Label>Описание</Form.Label>
              <Form.Control
                className="modal-input"
                as="textarea"
                rows={3}
                name="description"
                value={editFormData.description}
                onChange={handleEditInputChange}
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="editStatus">
              <Form.Label>Статус *</Form.Label>
              <Form.Select
                className="modal-select"
                name="statusId"
                value={editFormData.statusId}
                onChange={handleEditInputChange}
                isInvalid={!!editFieldErrors.statusId}
                required
              >
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Form.Select>
              <Form.Control.Feedback type="invalid">
                {editFieldErrors.statusId}
              </Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="editPhoto">
              <Form.Label>Фото</Form.Label>
              <Form.Control
                className="modal-input"
                type="file"
                onChange={handleEditFileChange}
                accept="image/*"
              />
            </Form.Group>

            <div className="modal-actions">
              <Button
                variant="primary"
                type="submit"
                disabled={statuses.length === 0 || regions.length === 0}
              >
                Сохранить
              </Button>
              <Button variant="outline-secondary" onClick={closeEditModal}>
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <style>{`
        .switch-btn {
          border: none;
          border-radius: 999px;
          padding: 10px 18px;
          background: #e5e7eb;
          color: #1f2937;
          font-weight: 700;
          transition: all 0.2s ease;
        }

        .switch-btn.active {
          background: #414147;
          color: #fff;
        }

        .card-link {
          text-decoration: none;
          color: inherit;
        }

        .apartments-card {
          position: relative;
          border: none;
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }

        .apartments-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 14px 30px rgba(0, 0, 0, 0.12);
        }

        .completed-card {
          filter: grayscale(100%);
          opacity: 0.92;
        }

        .completed-card::after {
          content: "";
          position: absolute;
          inset: 0;
          background: rgba(120, 120, 120, 0.12);
          pointer-events: none;
        }

        .completed-badge {
          position: absolute;
          top: 12px;
          left: 12px;
          z-index: 5;
          background: rgba(90, 90, 90, 0.96);
          color: white;
          font-size: 12px;
          font-weight: 700;
          padding: 6px 12px;
          border-radius: 14px;
          letter-spacing: 0.5px;
        }

        .compact-modal .modal-dialog {
          max-width: 760px;
        }

        .small-modal .modal-dialog,
        .password-modal .modal-dialog {
          max-width: 560px;
        }

        .compact-modal .modal-content,
        .small-modal .modal-content,
        .password-modal .modal-content {
          border: none;
          border-radius: 18px;
          overflow: hidden;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.15);
        }

        .compact-modal .modal-header,
        .small-modal .modal-header,
        .password-modal .modal-header {
          border-bottom: 1px solid #eef2f7;
          padding: 18px 22px 14px;
          background: #ffffff;
        }

        .compact-modal .modal-body,
        .small-modal .modal-body,
        .password-modal .modal-body {
          padding: 20px 22px 22px;
          background: #ffffff;
          max-height: 75vh;
          overflow-y: auto;
        }

        .modal-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          margin-top: 8px;
        }

        .modal-actions .btn {
          min-width: 130px;
          border-radius: 10px;
          font-weight: 600;
          padding: 10px 16px;
        }

        @media (max-width: 768px) {
          .compact-modal .modal-dialog,
          .small-modal .modal-dialog,
          .password-modal .modal-dialog {
            max-width: calc(100% - 20px);
            margin: 10px auto;
          }

          .modal-actions {
            flex-direction: column;
          }

          .modal-actions .btn {
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
};

export default Profile;