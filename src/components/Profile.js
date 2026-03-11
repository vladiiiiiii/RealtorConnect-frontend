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
  getMyApartments,
  addApartment,
  uploadApartmentPhoto,
  updateApartment,
  getApprovedReviews,
  getReviewsSummary,
} from "../services/api";

const normalizeList = (x) => {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  if (x.$values && Array.isArray(x.$values)) return x.$values;
  return [];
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

const emptyAptForm = {
  address: "",
  rooms: "",
  area: "",
  price: "",
  description: "",
  statusId: "1",
  floor: "0",
  housingType: "Новостройка",
};

const Profile = () => {
  const { user, setUser } = useContext(AuthContext);

  const [profileData, setProfileData] = useState(null);
  const [myApartments, setMyApartments] = useState([]);
  const [statuses, setStatuses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [myReviewsLoading, setMyReviewsLoading] = useState(false);
  const [myReviewsError, setMyReviewsError] = useState("");
  const [myReviews, setMyReviews] = useState([]);
  const [myReviewsSummary, setMyReviewsSummary] = useState({
    averageRating: 0,
    reviewsCount: 0,
  });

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

  const [showSelectEditModal, setShowSelectEditModal] = useState(false);
  const [selectedApartmentId, setSelectedApartmentId] = useState("");
  const [selectError, setSelectError] = useState("");

  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({ ...emptyAptForm });
  const [editPhoto, setEditPhoto] = useState(null);
  const [editError, setEditError] = useState("");

  const [statusError, setStatusError] = useState("");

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
      : "https://via.placeholder.com/300x400?text=No+Photo";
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

      if (Array.isArray(data) && data.length > 0) {
        setStatuses(data);
        setStatusError("");
      } else {
        throw new Error("Statuses empty");
      }
    } catch (err) {
      console.error("Error fetching statuses:", err);
      setStatusError("Не удалось загрузить статусы. Попробуйте позже.");
      setStatuses([]);
    }
  }, []);

  const fetchMyApts = useCallback(async () => {
    try {
      const res = await getMyApartments();
      const data = normalizeList(res.data);
      setMyApartments(Array.isArray(data) ? data : []);
      setSelectError("");
    } catch (err) {
      console.error("Error fetching my apartments:", err);
      setSelectError("Не удалось загрузить ваши квартиры.");
      setMyApartments([]);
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
    fetchMyApts();
  }, [fetchProfileData, fetchStatuses, fetchMyApts]);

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
    setAddFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAddFileChange = (e) => {
    setAddPhoto(e.target.files?.[0] || null);
  };

  const closeAddModal = () => {
    setShowAddModal(false);
    setAddError("");
    setAddFormData({ ...emptyAptForm });
    setAddPhoto(null);
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setAddError("");

    if (!addFormData.address || !addFormData.rooms || !addFormData.area || !addFormData.price) {
      setAddError("Пожалуйста, заполните все обязательные поля");
      return;
    }

    try {
      const apartment = {
        address: addFormData.address,
        rooms: parseInt(addFormData.rooms, 10),
        area: parseFloat(addFormData.area),
        price: parseFloat(addFormData.price),
        description: addFormData.description || null,
        statusId: parseInt(addFormData.statusId, 10) || 1,
        floor: parseInt(addFormData.floor, 10) || 0,
        housingType: addFormData.housingType,
      };

      const res = await addApartment(apartment);
      const newApartmentId = res.data?.id;

      if (addPhoto && newApartmentId) {
        const fd = new FormData();
        fd.append("file", addPhoto);
        await uploadApartmentPhoto(newApartmentId, fd);
      }

      await fetchMyApts();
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

    const apt = myApartments.find((x) => x.id === parseInt(selectedApartmentId, 10));
    if (!apt) {
      setSelectError("Выбранная квартира не найдена");
      return;
    }

    setEditFormData({
      address: apt.address || "",
      rooms: apt.rooms ?? "",
      area: apt.area ?? "",
      price: apt.price ?? "",
      description: apt.description || "",
      statusId: String(apt.statusId ?? 1),
      floor: String(apt.floor ?? 0),
      housingType: apt.housingType || "Новостройка",
    });

    setEditPhoto(null);
    setEditError("");
    setShowSelectEditModal(false);
    setShowEditModal(true);
  };

  const handleEditInputChange = (e) => {
    const { name, value } = e.target;
    setEditFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleEditFileChange = (e) => {
    setEditPhoto(e.target.files?.[0] || null);
  };

  const closeEditModal = () => {
    setShowEditModal(false);
    setEditError("");
    setEditPhoto(null);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError("");

    if (!selectedApartmentId) {
      setEditError("Не выбрана квартира");
      return;
    }

    if (!editFormData.address || !editFormData.rooms || !editFormData.area || !editFormData.price) {
      setEditError("Пожалуйста, заполните все обязательные поля");
      return;
    }

    try {
      const aptOriginal = myApartments.find((x) => x.id === parseInt(selectedApartmentId, 10));
      if (!aptOriginal) throw new Error("Apartment not found");

      const payload = {
        id: parseInt(selectedApartmentId, 10),
        address: editFormData.address,
        rooms: parseInt(editFormData.rooms, 10),
        area: parseFloat(editFormData.area),
        price: parseFloat(editFormData.price),
        description: editFormData.description || null,
        statusId: parseInt(editFormData.statusId, 10) || 1,
        floor: parseInt(editFormData.floor, 10) || 0,
        housingType: editFormData.housingType,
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
          <Nav.Link
            as={Button}
            onClick={() => setShowSettingsModal(true)}
            className="sub-nav-link"
          >
            Настройки
          </Nav.Link>

          <Nav.Link as={Link} to="/" className="sub-nav-link">
            Главная
          </Nav.Link>

          {canManageApartments && (
            <>
              <Nav.Link
                as={Button}
                onClick={() => setShowAddModal(true)}
                className="sub-nav-link"
              >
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

                <div style={{ marginTop: 16, color: "#6b7280", fontSize: 12 }}>
                  Email редактировать нельзя (пока).
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>

        <div style={{ marginTop: 18 }}>
          <Card style={{ borderRadius: 14, border: "1px solid #e5e7eb" }}>
            <Card.Body style={{ padding: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontWeight: 900, fontSize: 18, color: "#111827" }}>
                    Отзывы обо мне
                  </div>
                  <div
                    style={{
                      marginTop: 8,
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

                <Button
                  variant="outline-secondary"
                  onClick={fetchMyApprovedReviews}
                  style={{ borderRadius: 10, fontWeight: 800, height: "fit-content" }}
                >
                  Обновить
                </Button>
              </div>

              {myReviewsError && <Alert variant="warning" className="mt-3">{myReviewsError}</Alert>}

              {myReviewsLoading ? (
                <p className="text-muted" style={{ marginTop: 12, marginBottom: 0 }}>
                  Загрузка отзывов...
                </p>
              ) : myReviews.length > 0 ? (
                <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                  {myReviews.map((rv) => {
                    const authorName =
                      rv?.authorName || rv?.authorDisplayName || "Пользователь";
                    const authorPhotoRel =
                      rv?.authorPhotoUrl || rv?.authorPhotoURL || rv?.authorPhoto || null;
                    const authorPhoto = authorPhotoRel
                      ? `${API_BASE_URL}${authorPhotoRel}`
                      : "https://via.placeholder.com/48?text=U";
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
                <p className="text-muted" style={{ marginTop: 12, marginBottom: 0 }}>
                  Одобренных отзывов пока нет.
                </p>
              )}
            </Card.Body>
          </Card>
        </div>
      </Container>

      <Modal show={showSettingsModal} onHide={closeSettingsModal} centered backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title style={{ fontWeight: 800 }}>Настройки профиля</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {settingsError && <Alert variant="warning">{settingsError}</Alert>}

          <Form onSubmit={handleSettingsSubmit}>
            <Form.Group className="mb-3" controlId="formFirstName">
              <Form.Label>Имя</Form.Label>
              <Form.Control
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
              <Form.Control type="email" value={profileData.email} disabled />
              <Form.Text className="text-muted">
                Email пока нельзя менять через этот экран.
              </Form.Text>
            </Form.Group>

            <Form.Group className="mb-3" controlId="formPhone">
              <Form.Label>Номер телефона</Form.Label>
              <Form.Control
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
                type="file"
                name="photo"
                onChange={handleSettingsPhotoChange}
                accept="image/*"
              />
            </Form.Group>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Button
                variant="primary"
                type="submit"
                style={{ fontWeight: 700, borderRadius: 10 }}
              >
                Сохранить
              </Button>

              <Button
                variant="outline-dark"
                type="button"
                onClick={openPasswordModal}
                style={{ fontWeight: 700, borderRadius: 10 }}
              >
                Сменить пароль
              </Button>

              <Button
                variant="outline-secondary"
                onClick={closeSettingsModal}
                style={{ fontWeight: 700, borderRadius: 10 }}
              >
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal show={showPasswordModal} onHide={closePasswordModal} centered backdrop="static">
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
                  aria-label={showCurrentPassword ? "Скрыть пароль" : "Показать пароль"}
                >
                  {showCurrentPassword ? <FaEyeSlash /> : <FaEye />}
                </Button>
                <Form.Control.Feedback type="invalid">
                  {passwordFormErrors.currentPassword}
                </Form.Control.Feedback>
              </InputGroup>
            </Form.Group>

            <Form.Group className="mb-3" controlId="newPassword">
              <Form.Label>Новый пароль</Form.Label>
              <InputGroup>
                <Form.Control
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
                  aria-label={showNewPassword ? "Скрыть пароль" : "Показать пароль"}
                >
                  {showNewPassword ? <FaEyeSlash /> : <FaEye />}
                </Button>
                <Form.Control.Feedback type="invalid">
                  {passwordFormErrors.newPassword}
                </Form.Control.Feedback>
              </InputGroup>
              <Form.Text className="text-muted">Минимум 6 символов.</Form.Text>
            </Form.Group>

            <Form.Group className="mb-3" controlId="confirmNewPassword">
              <Form.Label>Повторите новый пароль</Form.Label>
              <InputGroup>
                <Form.Control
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
                  aria-label={
                    showConfirmNewPassword ? "Скрыть пароль" : "Показать пароль"
                  }
                >
                  {showConfirmNewPassword ? <FaEyeSlash /> : <FaEye />}
                </Button>

                <Form.Control.Feedback type="invalid">
                  {passwordFormErrors.confirmNewPassword ||
                    (passwordsDoNotMatch ? "Пароли не совпадают" : "")}
                </Form.Control.Feedback>

                <Form.Control.Feedback type="valid">
                  Пароли совпадают
                </Form.Control.Feedback>
              </InputGroup>

              {passwordsDoNotMatch && (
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

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Button
                variant="primary"
                type="submit"
                disabled={passwordLoading || passwordsDoNotMatch}
                style={{ fontWeight: 700, borderRadius: 10 }}
              >
                {passwordLoading ? "Сохранение..." : "Сменить пароль"}
              </Button>

              <Button
                variant="outline-secondary"
                type="button"
                onClick={closePasswordModal}
                disabled={passwordLoading}
                style={{ fontWeight: 700, borderRadius: 10 }}
              >
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal show={showAddModal} onHide={closeAddModal} centered backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title style={{ fontWeight: 800 }}>Добавить квартиру</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {addError && <Alert variant="danger">{addError}</Alert>}
          {statusError && <Alert variant="danger">{statusError}</Alert>}

          <Form onSubmit={handleAddSubmit}>
            <Form.Group className="mb-3" controlId="addAddress">
              <Form.Label>Адрес *</Form.Label>
              <Form.Control
                type="text"
                name="address"
                value={addFormData.address}
                onChange={handleAddInputChange}
                required
              />
            </Form.Group>

            <Row className="g-3">
              <Col md={4}>
                <Form.Group className="mb-3" controlId="addRooms">
                  <Form.Label>Комнаты *</Form.Label>
                  <Form.Control
                    type="number"
                    name="rooms"
                    value={addFormData.rooms}
                    onChange={handleAddInputChange}
                    min="1"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3" controlId="addArea">
                  <Form.Label>Площадь *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.1"
                    name="area"
                    value={addFormData.area}
                    onChange={handleAddInputChange}
                    min="0"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3" controlId="addPrice">
                  <Form.Label>Цена *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    name="price"
                    value={addFormData.price}
                    onChange={handleAddInputChange}
                    min="1"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row className="g-3">
              <Col md={4}>
                <Form.Group className="mb-3" controlId="addFloor">
                  <Form.Label>Этаж</Form.Label>
                  <Form.Control
                    type="number"
                    name="floor"
                    value={addFormData.floor}
                    onChange={handleAddInputChange}
                    min="0"
                  />
                </Form.Group>
              </Col>
              <Col md={8}>
                <Form.Group className="mb-3" controlId="addHousingType">
                  <Form.Label>Тип жилья</Form.Label>
                  <Form.Select
                    name="housingType"
                    value={addFormData.housingType}
                    onChange={handleAddInputChange}
                  >
                    {housingTypes.map((t) => (
                      <option key={t} value={t}>
                        {t.replace("_", " ")}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3" controlId="addDesc">
              <Form.Label>Описание</Form.Label>
              <Form.Control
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
                name="statusId"
                value={addFormData.statusId}
                onChange={handleAddInputChange}
                required
              >
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="addPhoto">
              <Form.Label>Фото</Form.Label>
              <Form.Control
                type="file"
                onChange={handleAddFileChange}
                accept="image/*"
              />
            </Form.Group>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Button
                variant="primary"
                type="submit"
                disabled={statuses.length === 0}
                style={{ fontWeight: 700, borderRadius: 10 }}
              >
                Добавить
              </Button>
              <Button
                variant="outline-secondary"
                onClick={closeAddModal}
                style={{ fontWeight: 700, borderRadius: 10 }}
              >
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal show={showSelectEditModal} onHide={closeSelectEditModal} centered backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title style={{ fontWeight: 800 }}>Выберите квартиру</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {selectError && <Alert variant="danger">{selectError}</Alert>}

          <Form onSubmit={openEditFromSelection}>
            <Form.Group className="mb-3" controlId="selectApartment">
              <Form.Label>Квартира *</Form.Label>
              <Form.Select
                value={selectedApartmentId || ""}
                onChange={handleSelectApartmentChange}
                required
              >
                <option value="">Выберите квартиру</option>
                {myApartments.map((apt) => (
                  <option key={apt.id} value={apt.id}>
                    {apt.address} (ID: {apt.id})
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Button
                variant="primary"
                type="submit"
                style={{ fontWeight: 700, borderRadius: 10 }}
              >
                Редактировать
              </Button>
              <Button
                variant="outline-secondary"
                onClick={closeSelectEditModal}
                style={{ fontWeight: 700, borderRadius: 10 }}
              >
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>

      <Modal show={showEditModal} onHide={closeEditModal} centered backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title style={{ fontWeight: 800 }}>Редактировать квартиру</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {editError && <Alert variant="danger">{editError}</Alert>}
          {statusError && <Alert variant="danger">{statusError}</Alert>}

          <Form onSubmit={handleEditSubmit}>
            <Form.Group className="mb-3" controlId="editAddress">
              <Form.Label>Адрес *</Form.Label>
              <Form.Control
                type="text"
                name="address"
                value={editFormData.address}
                onChange={handleEditInputChange}
                required
              />
            </Form.Group>

            <Row className="g-3">
              <Col md={4}>
                <Form.Group className="mb-3" controlId="editRooms">
                  <Form.Label>Комнаты *</Form.Label>
                  <Form.Control
                    type="number"
                    name="rooms"
                    value={editFormData.rooms}
                    onChange={handleEditInputChange}
                    min="1"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3" controlId="editArea">
                  <Form.Label>Площадь *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.1"
                    name="area"
                    value={editFormData.area}
                    onChange={handleEditInputChange}
                    min="0"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3" controlId="editPrice">
                  <Form.Label>Цена *</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    name="price"
                    value={editFormData.price}
                    onChange={handleEditInputChange}
                    min="1"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row className="g-3">
              <Col md={4}>
                <Form.Group className="mb-3" controlId="editFloor">
                  <Form.Label>Этаж</Form.Label>
                  <Form.Control
                    type="number"
                    name="floor"
                    value={editFormData.floor}
                    onChange={handleEditInputChange}
                    min="0"
                  />
                </Form.Group>
              </Col>
              <Col md={8}>
                <Form.Group className="mb-3" controlId="editHousingType">
                  <Form.Label>Тип жилья</Form.Label>
                  <Form.Select
                    name="housingType"
                    value={editFormData.housingType}
                    onChange={handleEditInputChange}
                  >
                    {housingTypes.map((t) => (
                      <option key={t} value={t}>
                        {t.replace("_", " ")}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3" controlId="editDesc">
              <Form.Label>Описание</Form.Label>
              <Form.Control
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
                name="statusId"
                value={editFormData.statusId}
                onChange={handleEditInputChange}
                required
              >
                {statuses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3" controlId="editPhoto">
              <Form.Label>Фото</Form.Label>
              <Form.Control
                type="file"
                onChange={handleEditFileChange}
                accept="image/*"
              />
            </Form.Group>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Button
                variant="primary"
                type="submit"
                disabled={statuses.length === 0}
                style={{ fontWeight: 700, borderRadius: 10 }}
              >
                Сохранить
              </Button>
              <Button
                variant="outline-secondary"
                onClick={closeEditModal}
                style={{ fontWeight: 700, borderRadius: 10 }}
              >
                Отмена
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default Profile;