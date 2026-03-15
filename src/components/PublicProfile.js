import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Container,
  Row,
  Col,
  Alert,
  Image,
  Button,
  Card,
  Form,
  Badge,
  Modal,
} from "react-bootstrap";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import { FaHeart, FaRegHeart, FaStar } from "react-icons/fa";
import { toast } from "react-toastify";

import { AuthContext } from "../context/AuthContext";
import { useChat } from "../context/ChatContext.js";
import {
  API_BASE_URL,
  getPublicClientProfile,
  getPublicRealtorProfile,
  getViewedApartmentIds,
  getMyFavorites,
  addFavorite,
  removeFavorite,
  createReview,
  updateReview,
  deleteReview,
  getReviewApartments,
} from "../services/api";

const clampRating = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(5, n));
};

const normalizeList = (x) => {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  if (x.$values && Array.isArray(x.$values)) return x.$values;
  if (x.data && Array.isArray(x.data)) return x.data;
  if (x.data && x.data.$values && Array.isArray(x.data.$values)) return x.data.$values;
  return [];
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

const dealStatusOptions = [
  { value: "dealCompleted", label: "Сделка состоялась" },
  { value: "showingHeld", label: "Был показ" },
  { value: "noAnswer", label: "Не отвечает на звонки" },
  { value: "dealFailed", label: "Сделка не состоялась" },
];

const getDealStatusLabel = (value) => {
  const normalized = String(value || "").trim().toLowerCase();
  const found = dealStatusOptions.find(
    (x) => String(x.value || "").trim().toLowerCase() === normalized
  );
  return found ? found.label : "Статус не указан";
};

const getReviewModerationLabel = (status) => {
  const s = String(status || "").trim().toLowerCase();
  if (s === "pending") return "На модерации";
  if (s === "rejected") return "Отклонён";
  if (s === "approved") return "Одобрен";
  return "Неизвестно";
};

const getReviewModerationBadgeVariant = (status) => {
  const s = String(status || "").trim().toLowerCase();
  if (s === "pending") return "warning";
  if (s === "rejected") return "danger";
  if (s === "approved") return "success";
  return "secondary";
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

const Stars = ({ value = 0, size = 16, interactive = false, onSelect, onOpen }) => {
  const v = clampRating(value);
  const [hover, setHover] = useState(0);
  const active = interactive ? hover || Math.round(v) : Math.round(v);

  const starStyle = (i) => {
    const isOn = i < active;
    return {
      cursor: interactive ? "pointer" : "default",
      color: isOn ? "#f59e0b" : "#9ca3af",
      opacity: isOn ? 1 : 0.35,
      transform: "translateY(-1px)",
      transition: "transform 0.12s ease, opacity 0.12s ease",
    };
  };

  return (
    <span
      style={{ display: "inline-flex", gap: 4, alignItems: "center", userSelect: "none" }}
      onMouseLeave={() => interactive && setHover(0)}
      aria-label="rating-stars"
    >
      {Array.from({ length: 5 }).map((_, i) => {
        const idx = i + 1;
        return (
          <FaStar
            key={i}
            size={size}
            style={starStyle(i)}
            onMouseEnter={() => interactive && setHover(idx)}
            onClick={() => {
              if (!interactive) return;
              onSelect?.(idx);
              onOpen?.();
            }}
            title={interactive ? `Поставить ${idx}` : ""}
          />
        );
      })}
    </span>
  );
};

const PublicProfile = () => {
  const { type, id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const { user } = useContext(AuthContext);
  const { toggleChat, setSelectedChat } = useChat();

  const profileId = useMemo(() => {
    const n = Number(id);
    return Number.isFinite(n) ? n : null;
  }, [id]);

  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [viewedIds, setViewedIds] = useState(new Set());

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewDealStatus, setReviewDealStatus] = useState("dealCompleted");
  const [reviewApartmentId, setReviewApartmentId] = useState("");
  const [sendingReview, setSendingReview] = useState(false);

  const [showReviewsModal, setShowReviewsModal] = useState(false);
  const commentRef = useRef(null);

  const [editingMyReview, setEditingMyReview] = useState(false);
  const [myEditRating, setMyEditRating] = useState(5);
  const [myEditComment, setMyEditComment] = useState("");
  const [myEditDealStatus, setMyEditDealStatus] = useState("dealCompleted");
  const [myEditApartmentId, setMyEditApartmentId] = useState("");
  const [savingMyReview, setSavingMyReview] = useState(false);
  const [deletingMyReview, setDeletingMyReview] = useState(false);

  const [reviewApartments, setReviewApartments] = useState([]);
  const [loadingReviewApartments, setLoadingReviewApartments] = useState(false);

  const [apartmentsTab, setApartmentsTab] = useState("active");

  const canLeaveReview = useMemo(() => {
    if (!user) return false;
    if (!(user.role === "Client" || user.role === "Realtor")) return false;
    if (!profileId) return false;
    return Number(user.id) !== Number(profileId);
  }, [user, profileId]);

  const targetTypeForReviewApi = useMemo(() => {
    if (type === "realtor") return "realtor";
    if (type === "client") return "client";
    return "";
  }, [type]);

  useEffect(() => {
    if (!user || !profileId) return;
    if (Number(user.id) === Number(profileId)) {
      navigate("/profile", { replace: true });
    }
  }, [user, profileId, navigate]);

  const loadProfile = async () => {
    setLoading(true);
    setError("");
    setData(null);

    try {
      if (!profileId) throw new Error("Некорректный id");

      let res;
      if (type === "realtor") {
        res = await getPublicRealtorProfile(profileId);
      } else if (type === "client") {
        res = await getPublicClientProfile(profileId);
      } else {
        throw new Error("Некорректный тип профиля");
      }

      setData(res.data);
    } catch (err) {
      console.error("Error loading public profile:", err);
      setError(err?.response?.data?.message || err?.message || "Не удалось загрузить профиль");
    } finally {
      setLoading(false);
    }
  };

  const loadReviewApartments = async () => {
    if (!canLeaveReview || !targetTypeForReviewApi || !profileId) {
      setReviewApartments([]);
      return;
    }

    setLoadingReviewApartments(true);

    try {
      const res = await getReviewApartments(targetTypeForReviewApi, profileId);
      setReviewApartments(normalizeList(res?.data));
    } catch (e) {
      console.error("Error loading review apartments:", e);
      setReviewApartments([]);
    } finally {
      setLoadingReviewApartments(false);
    }
  };

  useEffect(() => {
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, profileId]);

  useEffect(() => {
    const loadViewed = async () => {
      if (!(user && user.role === "Client")) {
        setViewedIds(new Set());
        return;
      }

      try {
        const res = await getViewedApartmentIds();
        const ids = res.data?.$values || res.data;
        setViewedIds(new Set(Array.isArray(ids) ? ids.map(Number) : []));
      } catch {
        setViewedIds(new Set());
      }
    };

    loadViewed();
  }, [user, location.pathname]);

  useEffect(() => {
    const loadFavs = async () => {
      if (!(user && user.role === "Client")) {
        setFavoriteIds(new Set());
        return;
      }

      try {
        const res = await getMyFavorites(user.id);
        const list = res.data?.$values || res.data || [];
        const ids = list
          .map((fav) => fav?.apartment?.id)
          .filter((x) => Number.isFinite(Number(x)))
          .map(Number);

        setFavoriteIds(new Set(ids));
      } catch {
        setFavoriteIds(new Set());
      }
    };

    loadFavs();
  }, [user, location.pathname]);

  useEffect(() => {
    if (showReviewsModal) {
      loadReviewApartments();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showReviewsModal, canLeaveReview, profileId, targetTypeForReviewApi]);

  const fullName = useMemo(() => {
    const fn = (data?.firstName || "").trim();
    const ln = (data?.lastName || "").trim();
    return `${fn} ${ln}`.trim() || "Пользователь";
  }, [data]);

  const phone = useMemo(() => data?.phone || "—", [data]);

  const photoSrc = useMemo(() => {
    return data?.photoUrl ? `${API_BASE_URL}${data.photoUrl}` : FALLBACK_PROFILE_IMAGE;
  }, [data]);

  const allApartments = useMemo(() => normalizeList(data?.apartments), [data]);

  const activeApartments = useMemo(
    () => allApartments.filter((apt) => !apt?.isCompleted),
    [allApartments]
  );

  const completedApartments = useMemo(
    () => allApartments.filter((apt) => apt?.isCompleted),
    [allApartments]
  );

  const apartments = apartmentsTab === "completed" ? completedApartments : activeApartments;

  const reviewsSummary = useMemo(() => data?.reviewsSummary || {}, [data]);
  const reviews = useMemo(() => normalizeList(data?.reviews), [data]);

  const rawMyReview = useMemo(() => data?.myReview || null, [data]);

  const myApprovedReviewFromList = useMemo(() => {
    if (!user || !reviews.length) return null;

    const myRole = String(user.role || "").toLowerCase();
    const expectedAuthorType =
      myRole === "client" ? "client" : myRole === "realtor" ? "realtor" : "";

    if (!expectedAuthorType) return null;

    return (
      reviews.find((rv) => {
        const authorType = String(rv?.authorUserType || "").toLowerCase();
        return Number(rv?.authorUserId) === Number(user.id) && authorType === expectedAuthorType;
      }) || null
    );
  }, [reviews, user]);

  const myReview = useMemo(() => {
    return rawMyReview || myApprovedReviewFromList || null;
  }, [rawMyReview, myApprovedReviewFromList]);

  const myReviewStatus = useMemo(
    () => String(myReview?.status || "").trim().toLowerCase(),
    [myReview]
  );

  const canEditMyReview = useMemo(() => {
    return myReviewStatus === "pending" || myReviewStatus === "rejected";
  }, [myReviewStatus]);

  const canDeleteMyReview = useMemo(() => {
    return !!myReview;
  }, [myReview]);

  const hasAnyMyReview = useMemo(() => {
    return !!rawMyReview || !!myApprovedReviewFromList;
  }, [rawMyReview, myApprovedReviewFromList]);

  useEffect(() => {
    if (!myReview) {
      setEditingMyReview(false);
      return;
    }

    setMyEditRating(clampRating(myReview.rating || 5) || 5);
    setMyEditComment(myReview.comment || "");
    setMyEditDealStatus(
      String(myReview.dealStatus || "").trim() ? myReview.dealStatus : "dealCompleted"
    );
    setMyEditApartmentId(
      myReview.apartmentId !== null && myReview.apartmentId !== undefined
        ? String(myReview.apartmentId)
        : ""
    );
  }, [myReview]);

  const handleMessage = () => {
    if (!user) {
      alert("Пожалуйста, войдите в систему, чтобы написать сообщение.");
      return;
    }

    if (!data?.id) {
      alert("Не удалось определить пользователя для чата.");
      return;
    }

    if (Number(user.id) === Number(data.id)) {
      navigate("/profile", { replace: true });
      return;
    }

    const receiverType = type === "realtor" ? "Realtor" : "Client";

    setSelectedChat({
      receiverId: data.id,
      receiverName: fullName,
      receiverType,
    });

    toggleChat();
  };

  const isViewed = (aptId) => viewedIds.has(Number(aptId));
  const isFav = (aptId) => favoriteIds.has(Number(aptId));

  const toggleFavorite = async (aptId) => {
    if (!user || user.role !== "Client") {
      toast.error("Войдите как клиент, чтобы добавлять в избранное.", {
        position: "top-right",
      });
      return;
    }

    const idNum = Number(aptId);
    const nowFav = favoriteIds.has(idNum);

    try {
      if (nowFav) {
        await removeFavorite(user.id, aptId);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(idNum);
          return next;
        });
        toast.success("Удалено из избранного", { position: "top-right" });
      } else {
        await addFavorite(user.id, aptId);
        setFavoriteIds((prev) => new Set(prev).add(idNum));
        toast.success("Добавлено в избранное", { position: "top-right" });
      }
    } catch {
      toast.error("Ошибка избранного", { position: "top-right" });
    }
  };

  const openReviewsModal = () => setShowReviewsModal(true);

  const closeReviewsModal = () => {
    setShowReviewsModal(false);
    setEditingMyReview(false);
  };

  const openModalAndGoToForm = () => {
    if (hasAnyMyReview) return;
    setShowReviewsModal(true);
    setTimeout(() => {
      commentRef.current?.focus?.();
    }, 250);
  };

  const clearNewReviewForm = () => {
    setReviewRating(5);
    setReviewComment("");
    setReviewDealStatus("dealCompleted");
    setReviewApartmentId("");
  };

  const submitReview = async () => {
    if (hasAnyMyReview) {
      toast.error("Вы уже оставили отзыв этому пользователю.", {
        position: "top-right",
      });
      return;
    }

    if (!canLeaveReview) {
      toast.error("Только авторизованный Client/Realtor может оставить отзыв.", {
        position: "top-right",
      });
      return;
    }

    if (!targetTypeForReviewApi || !profileId) {
      toast.error("Некорректная цель отзыва.", { position: "top-right" });
      return;
    }

    if (reviewRating < 1 || reviewRating > 5) {
      toast.error("Рейтинг должен быть 1..5", { position: "top-right" });
      return;
    }

    if (reviewComment && reviewComment.length > 2000) {
      toast.error("Комментарий слишком длинный (макс 2000)", { position: "top-right" });
      return;
    }

    if (!reviewDealStatus) {
      toast.error("Выберите статус отзыва.", { position: "top-right" });
      return;
    }

    setSendingReview(true);

    try {
      await createReview({
        targetUserType: targetTypeForReviewApi,
        targetUserId: profileId,
        rating: reviewRating,
        comment: reviewComment?.trim() || null,
        dealStatus: reviewDealStatus,
        apartmentId: reviewApartmentId ? Number(reviewApartmentId) : null,
      });

      toast.success("Отзыв отправлен на модерацию ✅", { position: "top-right" });
      clearNewReviewForm();
      await loadProfile();
    } catch (e) {
      const msg = e?.response?.data || e?.message || "Ошибка отправки отзыва";
      toast.error(String(msg), { position: "top-right" });
    } finally {
      setSendingReview(false);
    }
  };

  const saveMyReview = async () => {
    if (!myReview?.id) return;

    if (!canEditMyReview) {
      toast.error("Этот отзыв нельзя редактировать.", { position: "top-right" });
      return;
    }

    if (myEditRating < 1 || myEditRating > 5) {
      toast.error("Рейтинг должен быть 1..5", { position: "top-right" });
      return;
    }

    if (myEditComment && myEditComment.length > 2000) {
      toast.error("Комментарий слишком длинный (макс 2000)", { position: "top-right" });
      return;
    }

    if (!myEditDealStatus) {
      toast.error("Выберите статус отзыва.", { position: "top-right" });
      return;
    }

    setSavingMyReview(true);

    try {
      await updateReview(myReview.id, {
        rating: myEditRating,
        comment: myEditComment?.trim() || null,
        dealStatus: myEditDealStatus,
        apartmentId: myEditApartmentId ? Number(myEditApartmentId) : null,
      });

      toast.success("Отзыв обновлён и отправлен на модерацию ✅", { position: "top-right" });
      setEditingMyReview(false);
      await loadProfile();
    } catch (e) {
      const msg = e?.response?.data || e?.message || "Ошибка обновления отзыва";
      toast.error(String(msg), { position: "top-right" });
    } finally {
      setSavingMyReview(false);
    }
  };

  const removeMyReview = async () => {
    if (!myReview?.id) return;
    if (!canDeleteMyReview) return;

    if (!window.confirm("Удалить ваш отзыв?")) return;

    setDeletingMyReview(true);

    try {
      await deleteReview(myReview.id);
      toast.success("Отзыв удалён ✅", { position: "top-right" });
      setEditingMyReview(false);
      await loadProfile();
    } catch (e) {
      const msg = e?.response?.data || e?.message || "Ошибка удаления отзыва";
      toast.error(String(msg), { position: "top-right" });
    } finally {
      setDeletingMyReview(false);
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
        <Button variant="link" onClick={() => navigate(-1)} style={{ textDecoration: "none" }}>
          ← Назад
        </Button>
      </Container>
    );
  }

  if (!data) {
    return (
      <Container className="my-5">
        <Alert variant="warning">Профиль не найден</Alert>
        <Button variant="link" onClick={() => navigate(-1)} style={{ textDecoration: "none" }}>
          ← Назад
        </Button>
      </Container>
    );
  }

  const avg = Number(reviewsSummary?.averageRating || 0);
  const count = Number(reviewsSummary?.reviewsCount || 0);

  return (
    <Container className="my-5">
      <Button variant="link" onClick={() => navigate(-1)} style={{ textDecoration: "none" }}>
        ← Назад
      </Button>

      <Row className="align-items-stretch g-4 mt-1">
        <Col md={4} className="d-flex justify-content-center">
          <Image
            src={photoSrc}
            alt={fullName}
            style={{
              width: 300,
              height: 400,
              objectFit: "cover",
              borderRadius: 14,
              boxShadow: "0 8px 22px rgba(0,0,0,0.12)",
            }}
            onError={(e) => {
              e.currentTarget.src = FALLBACK_PROFILE_IMAGE;
            }}
          />
        </Col>

        <Col md={8}>
          <Card
            style={{
              height: "100%",
              background: "#f2f4f7",
              border: "1px solid #e5e7eb",
              borderRadius: 14,
              padding: 18,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ fontSize: "1.8rem", fontWeight: 700, color: "#111827" }}>
                {fullName}
              </div>

              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #e5e7eb",
                  borderRadius: 12,
                  padding: 14,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <div style={{ color: "#6b7280", fontSize: 14, marginBottom: 6 }}>
                    Отзывы
                  </div>

                  <div
                    style={{
                      display: "flex",
                      gap: 10,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <Stars
                      value={avg}
                      size={18}
                      interactive={canLeaveReview && !hasAnyMyReview}
                      onSelect={(v) => setReviewRating(v)}
                      onOpen={openModalAndGoToForm}
                    />

                    <div style={{ fontSize: 16, color: "#111827", fontWeight: 700 }}>
                      {avg.toFixed(2)}
                    </div>
                    <div style={{ color: "#6b7280" }}>({count} шт.)</div>

                    <Button
                      variant="outline-secondary"
                      size="sm"
                      onClick={openReviewsModal}
                      style={{ borderRadius: 10, fontWeight: 600 }}
                    >
                      Открыть
                    </Button>
                  </div>

                  {canLeaveReview && !hasAnyMyReview && (
                    <div style={{ marginTop: 6, color: "#6b7280", fontSize: 12 }}>
                      Кликни, чтобы выбрать рейтинг и перейти к форме отзыва.
                    </div>
                  )}
                </div>

                {hasAnyMyReview ? (
                  myReview ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
                      <Badge bg="secondary" style={{ padding: "10px 12px", borderRadius: 999 }}>
                        Ваш отзыв: {myReview.rating}/5
                      </Badge>
                      <Badge bg={getReviewModerationBadgeVariant(myReview.status)}>
                        {getReviewModerationLabel(myReview.status)}
                      </Badge>
                    </div>
                  ) : (
                    <Badge bg="secondary" style={{ padding: "10px 12px", borderRadius: 999 }}>
                      Ваш отзыв уже оставлен
                    </Badge>
                  )
                ) : (
                  canLeaveReview && (
                    <Badge bg="light" text="dark" style={{ padding: "10px 12px", borderRadius: 999 }}>
                      Можно оставить отзыв
                    </Badge>
                  )
                )}
              </div>

              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #e5e7eb",
                  borderRadius: 12,
                  padding: 14,
                }}
              >
                <div style={{ color: "#6b7280", fontSize: 14, marginBottom: 6 }}>
                  Контакты
                </div>
                <div style={{ fontSize: 16, color: "#111827" }}>
                  <strong>Телефон:</strong> {phone}
                </div>
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Button
                  onClick={handleMessage}
                  style={{
                    background: "#1a73e8",
                    border: "none",
                    padding: "12px 18px",
                    borderRadius: 10,
                    fontWeight: 600,
                    width: "fit-content",
                  }}
                >
                  Написать сообщение
                </Button>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      <Modal
        show={showReviewsModal}
        onHide={closeReviewsModal}
        centered
        size="lg"
        backdrop="static"
        keyboard
      >
        <Modal.Header closeButton style={{ borderBottom: "1px solid #e5e7eb" }}>
          <Modal.Title style={{ fontWeight: 800 }}>Отзывы — {fullName}</Modal.Title>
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

              {hasAnyMyReview ? (
                myReview ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
                    <Badge
                      bg="secondary"
                      style={{ padding: "10px 12px", borderRadius: 999, height: "fit-content" }}
                    >
                      Ваш отзыв: {myReview.rating}/5
                    </Badge>
                    <Badge bg={getReviewModerationBadgeVariant(myReview.status)}>
                      {getReviewModerationLabel(myReview.status)}
                    </Badge>
                  </div>
                ) : (
                  <Badge
                    bg="secondary"
                    style={{ padding: "10px 12px", borderRadius: 999, height: "fit-content" }}
                  >
                    Ваш отзыв уже оставлен
                  </Badge>
                )
              ) : (
                canLeaveReview && (
                  <Badge
                    bg="light"
                    text="dark"
                    style={{ padding: "10px 12px", borderRadius: 999, height: "fit-content" }}
                  >
                    Можно оставить отзыв
                  </Badge>
                )
              )}
            </Card.Body>
          </Card>

          {myReview && (
            <Card style={{ borderRadius: 12, border: "1px solid #e5e7eb", marginBottom: 12 }}>
              <Card.Body>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ fontWeight: 800 }}>Ваш отзыв</div>
                  <div style={{ color: "#6b7280", fontSize: 13 }}>
                    {myReview.createdAtUtc ? new Date(myReview.createdAtUtc).toLocaleString() : ""}
                  </div>
                </div>

                {!editingMyReview ? (
                  <>
                    <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 10 }}>
                      <Stars value={myReview.rating} size={16} />
                      <div style={{ fontWeight: 800 }}>{myReview.rating}/5</div>
                    </div>

                    <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <Badge bg={getReviewModerationBadgeVariant(myReview.status)}>
                        {getReviewModerationLabel(myReview.status)}
                      </Badge>
                    </div>

                    <div style={{ marginTop: 8, fontSize: 13, color: "#6b7280" }}>
                      {getDealStatusLabel(myReview.dealStatus)}
                      {myReview.apartmentAddress ? ` • ${myReview.apartmentAddress}` : ""}
                    </div>

                    {myReview.comment && (
                      <div style={{ marginTop: 10, color: "#111827" }}>{myReview.comment}</div>
                    )}

                    <div style={{ marginTop: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
                      {canEditMyReview && (
                        <Button
                          variant="outline-primary"
                          onClick={() => setEditingMyReview(true)}
                          style={{ borderRadius: 10, fontWeight: 700 }}
                        >
                          Редактировать
                        </Button>
                      )}

                      {canDeleteMyReview && (
                        <Button
                          variant="outline-danger"
                          onClick={removeMyReview}
                          disabled={deletingMyReview}
                          style={{ borderRadius: 10, fontWeight: 700 }}
                        >
                          {deletingMyReview ? "Удаление..." : "Удалить"}
                        </Button>
                      )}

                      {canEditMyReview && (
                        <div style={{ color: "#6b7280", fontSize: 12, alignSelf: "center" }}>
                          После изменения отзыв снова отправится на модерацию.
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ marginTop: 10, color: "#6b7280", fontSize: 13 }}>
                      Рейтинг (кликни по звёздам)
                    </div>
                    <Stars
                      value={myEditRating}
                      size={22}
                      interactive
                      onSelect={(v) => setMyEditRating(v)}
                    />
                    <div style={{ marginTop: 6, fontWeight: 800 }}>{myEditRating}/5</div>

                    <Form.Label style={{ marginTop: 12 }}>Статус</Form.Label>
                    <Form.Select
                      value={myEditDealStatus}
                      onChange={(e) => setMyEditDealStatus(e.target.value)}
                    >
                      {dealStatusOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Form.Select>

                    <Form.Label style={{ marginTop: 12 }}>Квартира</Form.Label>
                    <Form.Select
                      value={myEditApartmentId}
                      onChange={(e) => setMyEditApartmentId(e.target.value)}
                      disabled={loadingReviewApartments}
                    >
                      <option value="">Не выбрана</option>
                      {reviewApartments.map((apt) => (
                        <option key={apt.id} value={apt.id}>
                          {apt.displayName}
                          {apt.isCompleted ? " — завершённая" : " — активная"}
                        </option>
                      ))}
                    </Form.Select>

                    <Form.Label style={{ marginTop: 10 }}>Комментарий</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={2}
                      maxLength={2000}
                      value={myEditComment}
                      onChange={(e) => setMyEditComment(e.target.value)}
                      placeholder="Комментарий (необязательно)"
                    />
                    <div style={{ color: "#6b7280", fontSize: 12, marginTop: 4 }}>
                      {(myEditComment || "").length}/2000
                    </div>

                    <div style={{ marginTop: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <Button
                        onClick={saveMyReview}
                        disabled={savingMyReview}
                        style={{
                          background: "#111827",
                          border: "none",
                          borderRadius: 10,
                          fontWeight: 700,
                        }}
                      >
                        {savingMyReview ? "Сохранение..." : "Сохранить"}
                      </Button>

                      <Button
                        variant="outline-secondary"
                        onClick={() => {
                          setEditingMyReview(false);
                          setMyEditRating(clampRating(myReview.rating || 5) || 5);
                          setMyEditComment(myReview.comment || "");
                          setMyEditDealStatus(
                            String(myReview.dealStatus || "").trim()
                              ? myReview.dealStatus
                              : "dealCompleted"
                          );
                          setMyEditApartmentId(
                            myReview.apartmentId !== null && myReview.apartmentId !== undefined
                              ? String(myReview.apartmentId)
                              : ""
                          );
                        }}
                        style={{ borderRadius: 10, fontWeight: 700 }}
                      >
                        Отмена
                      </Button>
                    </div>
                  </>
                )}
              </Card.Body>
            </Card>
          )}

          {canLeaveReview && !hasAnyMyReview && (
            <Card style={{ borderRadius: 12, border: "1px solid #e5e7eb", marginBottom: 12 }}>
              <Card.Body>
                <div style={{ fontWeight: 800, marginBottom: 10 }}>Оставить отзыв</div>

                <Row className="g-3">
                  <Col md={12}>
                    <div style={{ color: "#6b7280", fontSize: 13, marginBottom: 6 }}>
                      Рейтинг (кликни по звёздам)
                    </div>

                    <Stars
                      value={reviewRating}
                      size={22}
                      interactive
                      onSelect={(v) => setReviewRating(v)}
                    />
                    <div style={{ marginTop: 6, fontWeight: 700, color: "#111827" }}>
                      Выбрано: {reviewRating}/5
                    </div>
                  </Col>

                  <Col md={12}>
                    <Form.Label>Статус</Form.Label>
                    <Form.Select
                      value={reviewDealStatus}
                      onChange={(e) => setReviewDealStatus(e.target.value)}
                    >
                      {dealStatusOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Form.Select>
                  </Col>

                  <Col md={12}>
                    <Form.Label>Квартира</Form.Label>
                    <Form.Select
                      value={reviewApartmentId}
                      onChange={(e) => setReviewApartmentId(e.target.value)}
                      disabled={loadingReviewApartments}
                    >
                      <option value="">Не выбрана</option>
                      {reviewApartments.map((apt) => (
                        <option key={apt.id} value={apt.id}>
                          {apt.displayName}
                          {apt.isCompleted ? " — завершённая" : " — активная"}
                        </option>
                      ))}
                    </Form.Select>
                    <div style={{ color: "#6b7280", fontSize: 12, marginTop: 4 }}>
                      Можно выбрать активную или завершённую квартиру.
                    </div>
                  </Col>

                  <Col md={12}>
                    <Form.Label style={{ marginTop: 8 }}>Комментарий (необязательно)</Form.Label>
                    <Form.Control
                      ref={commentRef}
                      as="textarea"
                      rows={2}
                      maxLength={2000}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Например: Всё понравилось, рекомендую"
                    />
                    <div style={{ color: "#6b7280", fontSize: 12, marginTop: 4 }}>
                      {reviewComment.length}/2000
                    </div>
                  </Col>
                </Row>

                <div style={{ marginTop: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <Button
                    disabled={sendingReview}
                    onClick={submitReview}
                    style={{
                      background: "#111827",
                      border: "none",
                      padding: "10px 16px",
                      borderRadius: 10,
                      fontWeight: 700,
                    }}
                  >
                    {sendingReview ? "Отправка..." : "Отправить (на модерацию)"}
                  </Button>

                  <Button
                    variant="outline-secondary"
                    onClick={() => {
                      clearNewReviewForm();
                      commentRef.current?.focus?.();
                    }}
                    style={{ borderRadius: 10, fontWeight: 700 }}
                  >
                    Очистить
                  </Button>
                </div>
              </Card.Body>
            </Card>
          )}

          <div style={{ marginTop: 6 }}>
            <div style={{ fontWeight: 800, marginBottom: 10 }}>Одобренные отзывы</div>

            {reviews.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {reviews.map((rv) => {
                  const authorName = rv?.authorName || rv?.authorDisplayName || "Пользователь";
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
                                    fontWeight: 800,
                                    color: "#111827",
                                    textDecoration: "none",
                                  }}
                                  onMouseEnter={(e) =>
                                    (e.currentTarget.style.textDecoration = "underline")
                                  }
                                  onMouseLeave={(e) =>
                                    (e.currentTarget.style.textDecoration = "none")
                                  }
                                  onClick={() => {
                                    setShowReviewsModal(false);
                                    setEditingMyReview(false);
                                  }}
                                >
                                  {authorName}
                                </Link>
                              ) : (
                                <div style={{ fontWeight: 800 }}>{authorName}</div>
                              )}

                              <div style={{ color: "#6b7280", fontSize: 13 }}>
                                {rv.createdAtUtc ? new Date(rv.createdAtUtc).toLocaleString() : ""}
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
                              <div style={{ fontWeight: 800 }}>{rv.rating}/5</div>
                            </div>

                            <div style={{ marginTop: 6, fontSize: 13, color: "#6b7280" }}>
                              {getDealStatusLabel(rv.dealStatus)}
                              {rv.apartmentAddress ? ` • ${rv.apartmentAddress}` : ""}
                            </div>

                            {rv.comment && (
                              <div style={{ marginTop: 8, color: "#111827" }}>{rv.comment}</div>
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
          </div>
        </Modal.Body>

        <Modal.Footer style={{ borderTop: "1px solid #e5e7eb" }}>
          <Button
            variant="secondary"
            onClick={closeReviewsModal}
            style={{ borderRadius: 10, fontWeight: 700 }}
          >
            Закрыть
          </Button>
        </Modal.Footer>
      </Modal>

      <div style={{ marginTop: 28 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
            marginBottom: 12,
          }}
        >
          <h3 style={{ fontWeight: 700, marginBottom: 0 }}>Объявления пользователя</h3>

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

        <Row>
          {apartments.length > 0 ? (
            apartments.map((apt) => {
              const viewed = isViewed(apt.id);
              const fav = isFav(apt.id);

              return (
                <Col key={apt.id} xs={12} sm={6} md={4} lg={3} className="mb-4">
                  <Link to={`/apartments/${apt.id}`} style={{ textDecoration: "none" }}>
                    <Card
                      className={`apartments-card ${viewed ? "viewed" : ""} ${
                        apt.isCompleted ? "completed-card" : ""
                      }`}
                      style={{ height: "100%" }}
                    >
                      <div className="image-wrapper">
                        {apt.isCompleted && <div className="completed-badge">ЗАВЕРШЕНО</div>}
                        <Card.Img
                          variant="top"
                          src={
                            apt.photoUrl
                              ? `${API_BASE_URL}${apt.photoUrl}`
                              : FALLBACK_APARTMENT_IMAGE
                          }
                          style={{ height: 200, objectFit: "cover" }}
                          className={viewed ? "viewed-img" : ""}
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_APARTMENT_IMAGE;
                          }}
                        />
                        {viewed && <div className="viewed-badge">Просмотрено</div>}
                      </div>

                      <Card.Body className="d-flex flex-column">
                        <Card.Text className="flex-grow-1" style={{ fontSize: 14 }}>
                          <strong>{apt.rooms}-комн.</strong>
                          <br />
                          {apt.address}
                          <br />
                          <strong>{Number(apt.price || 0).toLocaleString()} ₽</strong>
                          {apt.completedAtUtc && (
                            <>
                              <br />
                              <span style={{ color: "#6b7280" }}>
                                Завершено: {new Date(apt.completedAtUtc).toLocaleDateString()}
                              </span>
                            </>
                          )}
                        </Card.Text>

                        {(!user || user.role === "Client") && (
                          <div className="d-flex justify-content-end">
                            <Button
                              variant="link"
                              className="p-0 favorite-button"
                              onClick={(e) => {
                                e.preventDefault();
                                toggleFavorite(apt.id);
                              }}
                              title={fav ? "Удалить из избранного" : "Добавить в избранное"}
                            >
                              {fav ? (
                                <FaHeart size={24} className="favorite-icon favorite-icon-filled" />
                              ) : (
                                <FaRegHeart size={24} className="favorite-icon favorite-icon-empty" />
                              )}
                            </Button>
                          </div>
                        )}
                      </Card.Body>
                    </Card>
                  </Link>
                </Col>
              );
            })
          ) : (
            <p className="text-muted">
              {apartmentsTab === "completed"
                ? "Завершённых объявлений нет."
                : "Публичных активных объявлений нет."}
            </p>
          )}
        </Row>
      </div>

      <style jsx>{`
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

        .apartments-card {
          overflow: hidden;
          border-radius: 12px;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          border: none;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
          position: relative;
        }

        .apartments-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 8px 18px rgba(0, 0, 0, 0.12);
        }

        .apartments-card.viewed {
          opacity: 0.72;
        }

        .completed-card {
          filter: grayscale(100%);
          opacity: 0.9;
        }

        .viewed-img {
          filter: grayscale(35%);
        }

        .image-wrapper {
          position: relative;
        }

        .viewed-badge {
          position: absolute;
          left: 10px;
          top: 10px;
          background: rgba(17, 24, 39, 0.65);
          color: #fff;
          font-size: 12px;
          font-weight: 600;
          padding: 6px 10px;
          border-radius: 999px;
          backdrop-filter: blur(2px);
          pointer-events: none;
        }

        .completed-badge {
          position: absolute;
          right: 10px;
          top: 10px;
          background: rgba(90, 90, 90, 0.96);
          color: #fff;
          font-size: 12px;
          font-weight: 700;
          padding: 6px 10px;
          border-radius: 999px;
          z-index: 5;
          pointer-events: none;
        }

        .favorite-button {
          transition: transform 0.15s ease;
          text-decoration: none !important;
        }

        .favorite-button:hover {
          transform: scale(1.12);
        }

        .favorite-icon-empty {
          fill: none !important;
          stroke: #bdc3c7 !important;
          stroke-width: 30 !important;
        }

        .favorite-icon-filled {
          fill: #e74c3c !important;
        }
      `}</style>
    </Container>
  );
};

export default PublicProfile;