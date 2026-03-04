// src/components/PublicProfile.jsx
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
  return [];
};

// "Client"/"Realtor" -> "client"/"realtor"
const toRouteType = (t) => {
  const s = String(t || "").toLowerCase();
  if (s.includes("client")) return "client";
  if (s.includes("realtor")) return "realtor";
  return "";
};

// Под твой роут PublicProfile
const buildPublicProfileUrl = (authorUserType, authorUserId) => {
  const rt = toRouteType(authorUserType);
  const id = Number(authorUserId);
  if (!rt || !Number.isFinite(id) || id <= 0) return null;
  return `/public/${rt}/${id}`;
};

/**
 * ⭐️ Звёзды:
 * - interactive=true: hover + click (1..5)
 */
const Stars = ({ value = 0, size = 16, interactive = false, onSelect, onOpen }) => {
  const v = clampRating(value);
  const [hover, setHover] = useState(0);
  const active = interactive ? (hover || Math.round(v)) : Math.round(v);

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
  const { type, id } = useParams(); // client | realtor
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

  // просмотрено/избранное
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [viewedIds, setViewedIds] = useState(new Set());

  // create review
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [sendingReview, setSendingReview] = useState(false);

  // modal reviews
  const [showReviewsModal, setShowReviewsModal] = useState(false);
  const commentRef = useRef(null);

  // edit my review
  const [editingMyReview, setEditingMyReview] = useState(false);
  const [myEditRating, setMyEditRating] = useState(5);
  const [myEditComment, setMyEditComment] = useState("");
  const [savingMyReview, setSavingMyReview] = useState(false);
  const [deletingMyReview, setDeletingMyReview] = useState(false);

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

  // запрет перехода в свой публичный профиль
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
      if (type === "realtor") res = await getPublicRealtorProfile(profileId);
      else if (type === "client") res = await getPublicClientProfile(profileId);
      else throw new Error("Некорректный тип профиля");

      setData(res.data);
    } catch (err) {
      console.error("Error loading public profile:", err);
      setError(err?.response?.data?.message || err?.message || "Не удалось загрузить профиль");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, profileId]);

  // viewed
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

  // favorites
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

  const fullName = useMemo(() => {
    const fn = (data?.firstName || "").trim();
    const ln = (data?.lastName || "").trim();
    return `${fn} ${ln}`.trim() || "Пользователь";
  }, [data]);

  const phone = useMemo(() => data?.phone || "—", [data]);

  const photoSrc = useMemo(() => {
    return data?.photoUrl ? `${API_BASE_URL}${data.photoUrl}` : "https://via.placeholder.com/300x400?text=No+Photo";
  }, [data]);

  const apartments = useMemo(() => normalizeList(data?.apartments), [data]);

  // reviews from dto
  const reviewsSummary = useMemo(() => data?.reviewsSummary || {}, [data]);
  const reviews = useMemo(() => normalizeList(data?.reviews), [data]);

  // myReview может быть в dto
  const myReview = useMemo(() => data?.myReview || null, [data]);

  // подставить значения в edit state, когда myReview загрузился
  useEffect(() => {
    if (!myReview) {
      setEditingMyReview(false);
      return;
    }
    setMyEditRating(clampRating(myReview.rating || 5) || 5);
    setMyEditComment(myReview.comment || "");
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
      toast.error("Войдите как клиент, чтобы добавлять в избранное.", { position: "top-right" });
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
    setShowReviewsModal(true);
    setTimeout(() => {
      commentRef.current?.focus?.();
    }, 250);
  };

  // CREATE review
  const submitReview = async () => {
    if (!canLeaveReview) {
      toast.error("Только авторизованный Client/Realtor может оставить отзыв.", { position: "top-right" });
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

    setSendingReview(true);
    try {
      await createReview({
        targetUserType: targetTypeForReviewApi,
        targetUserId: profileId,
        rating: reviewRating,
        comment: reviewComment?.trim() || null,
      });

      toast.success("Отзыв отправлен на модерацию ✅", { position: "top-right" });
      setReviewComment("");
      setReviewRating(5);

      await loadProfile();
    } catch (e) {
      const msg = e?.response?.data || e?.message || "Ошибка отправки отзыва";
      toast.error(String(msg), { position: "top-right" });
    } finally {
      setSendingReview(false);
    }
  };

  // UPDATE my review
  const saveMyReview = async () => {
    if (!myReview?.id) return;

    if (myEditRating < 1 || myEditRating > 5) {
      toast.error("Рейтинг должен быть 1..5", { position: "top-right" });
      return;
    }
    if (myEditComment && myEditComment.length > 2000) {
      toast.error("Комментарий слишком длинный (макс 2000)", { position: "top-right" });
      return;
    }

    setSavingMyReview(true);
    try {
      await updateReview(myReview.id, {
        rating: myEditRating,
        comment: myEditComment?.trim() || null,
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

  // DELETE my review
  const removeMyReview = async () => {
    if (!myReview?.id) return;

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
        {/* Фото слева */}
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
          />
        </Col>

        {/* Контакты справа */}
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
              <div style={{ fontSize: "1.8rem", fontWeight: 700, color: "#111827" }}>{fullName}</div>

              {/* Reviews summary */}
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
                  <div style={{ color: "#6b7280", fontSize: 14, marginBottom: 6 }}>Отзывы</div>

                  <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <Stars
                      value={avg}
                      size={18}
                      interactive={canLeaveReview && !myReview}
                      onSelect={(v) => setReviewRating(v)}
                      onOpen={openModalAndGoToForm}
                    />

                    <div style={{ fontSize: 16, color: "#111827", fontWeight: 700 }}>{avg.toFixed(2)}</div>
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

                  {canLeaveReview && !myReview && (
                    <div style={{ marginTop: 6, color: "#6b7280", fontSize: 12 }}>
                      Кликни, чтобы выбрать рейтинг и перейти к форме отзыва.
                    </div>
                  )}
                </div>

                {myReview ? (
                  <Badge bg="secondary" style={{ padding: "10px 12px", borderRadius: 999 }}>
                    Ваш отзыв: {myReview.rating}/5
                  </Badge>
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
                <div style={{ color: "#6b7280", fontSize: 14, marginBottom: 6 }}>Контакты</div>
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

      {/* MODAL: Reviews */}
      <Modal show={showReviewsModal} onHide={closeReviewsModal} centered size="lg" backdrop="static" keyboard>
        <Modal.Header closeButton style={{ borderBottom: "1px solid #e5e7eb" }}>
          <Modal.Title style={{ fontWeight: 800 }}>Отзывы — {fullName}</Modal.Title>
        </Modal.Header>

        <Modal.Body style={{ background: "#f8fafc" }}>
          {/* Summary */}
          <Card style={{ borderRadius: 12, border: "1px solid #e5e7eb", marginBottom: 12 }}>
            <Card.Body style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <div style={{ color: "#6b7280", fontSize: 13 }}>Средний рейтинг</div>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 6 }}>
                  <Stars value={avg} size={18} />
                  <div style={{ fontWeight: 800, fontSize: 18 }}>{avg.toFixed(2)}</div>
                  <div style={{ color: "#6b7280" }}>({count} шт.)</div>
                </div>
              </div>

              {myReview ? (
                <Badge bg="secondary" style={{ padding: "10px 12px", borderRadius: 999, height: "fit-content" }}>
                  Ваш отзыв: {myReview.rating}/5
                </Badge>
              ) : (
                canLeaveReview && (
                  <Badge bg="light" text="dark" style={{ padding: "10px 12px", borderRadius: 999, height: "fit-content" }}>
                    Можно оставить отзыв
                  </Badge>
                )
              )}
            </Card.Body>
          </Card>

          {/* My Review (view + edit + delete) */}
          {myReview && (
            <Card style={{ borderRadius: 12, border: "1px solid #e5e7eb", marginBottom: 12 }}>
              <Card.Body>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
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

                    {myReview.comment && <div style={{ marginTop: 10, color: "#111827" }}>{myReview.comment}</div>}

                    <div style={{ marginTop: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <Button
                        variant="outline-primary"
                        onClick={() => setEditingMyReview(true)}
                        style={{ borderRadius: 10, fontWeight: 700 }}
                      >
                        Редактировать
                      </Button>

                      <Button
                        variant="outline-danger"
                        onClick={removeMyReview}
                        disabled={deletingMyReview}
                        style={{ borderRadius: 10, fontWeight: 700 }}
                      >
                        {deletingMyReview ? "Удаление..." : "Удалить"}
                      </Button>

                      <div style={{ color: "#6b7280", fontSize: 12, alignSelf: "center" }}>
                        После изменения отзыв снова отправится на модерацию.
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ marginTop: 10, color: "#6b7280", fontSize: 13 }}>Рейтинг (кликни по звёздам)</div>
                    <Stars value={myEditRating} size={22} interactive onSelect={(v) => setMyEditRating(v)} />
                    <div style={{ marginTop: 6, fontWeight: 800 }}>{myEditRating}/5</div>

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
                        style={{ background: "#111827", border: "none", borderRadius: 10, fontWeight: 700 }}
                      >
                        {savingMyReview ? "Сохранение..." : "Сохранить"}
                      </Button>

                      <Button
                        variant="outline-secondary"
                        onClick={() => {
                          setEditingMyReview(false);
                          setMyEditRating(clampRating(myReview.rating || 5) || 5);
                          setMyEditComment(myReview.comment || "");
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

          {/* Form: create review */}
          {canLeaveReview && !myReview && (
            <Card style={{ borderRadius: 12, border: "1px solid #e5e7eb", marginBottom: 12 }}>
              <Card.Body>
                <div style={{ fontWeight: 800, marginBottom: 10 }}>Оставить отзыв</div>

                <Row className="g-3">
                  <Col md={12}>
                    <div style={{ color: "#6b7280", fontSize: 13, marginBottom: 6 }}>
                      Рейтинг (кликни по звёздам)
                    </div>

                    <Stars value={reviewRating} size={22} interactive onSelect={(v) => setReviewRating(v)} />
                    <div style={{ marginTop: 6, fontWeight: 700, color: "#111827" }}>Выбрано: {reviewRating}/5</div>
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
                    style={{ background: "#111827", border: "none", padding: "10px 16px", borderRadius: 10, fontWeight: 700 }}
                  >
                    {sendingReview ? "Отправка..." : "Отправить (на модерацию)"}
                  </Button>

                  <Button
                    variant="outline-secondary"
                    onClick={() => {
                      setReviewRating(5);
                      setReviewComment("");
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

          {/* Reviews list */}
          <div style={{ marginTop: 6 }}>
            <div style={{ fontWeight: 800, marginBottom: 10 }}>Одобренные отзывы</div>

            {reviews.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {reviews.map((rv) => {
                  // поддержим и старые/разные названия полей
                  const authorName = rv?.authorName || rv?.authorDisplayName || "Пользователь";
                  const authorPhotoRel = rv?.authorPhotoUrl || rv?.authorPhotoURL || rv?.authorPhoto || null;
                  const authorPhoto = authorPhotoRel ? `${API_BASE_URL}${authorPhotoRel}` : "https://via.placeholder.com/48?text=U";

                  const authorProfileUrl = buildPublicProfileUrl(rv?.authorUserType, rv?.authorUserId);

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
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                              {authorProfileUrl ? (
                                <Link
                                  to={authorProfileUrl}
                                  style={{ fontWeight: 800, color: "#111827", textDecoration: "none" }}
                                  onMouseEnter={(e) => (e.currentTarget.style.textDecoration = "underline")}
                                  onMouseLeave={(e) => (e.currentTarget.style.textDecoration = "none")}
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

                            <div style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 10 }}>
                              <Stars value={rv.rating} size={15} />
                              <div style={{ fontWeight: 800 }}>{rv.rating}/5</div>
                            </div>

                            {rv.comment && <div style={{ marginTop: 8, color: "#111827" }}>{rv.comment}</div>}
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
          <Button variant="secondary" onClick={closeReviewsModal} style={{ borderRadius: 10, fontWeight: 700 }}>
            Закрыть
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Объявления пользователя */}
      <div style={{ marginTop: 28 }}>
        <h3 style={{ fontWeight: 700, marginBottom: 12 }}>Объявления пользователя</h3>

        <Row>
          {apartments.length > 0 ? (
            apartments.map((apt) => {
              const viewed = isViewed(apt.id);
              const fav = isFav(apt.id);

              return (
                <Col key={apt.id} xs={12} sm={6} md={4} lg={3} className="mb-4">
                  <Link to={`/apartments/${apt.id}`} style={{ textDecoration: "none" }}>
                    <Card className={`apartments-card ${viewed ? "viewed" : ""}`} style={{ height: "100%" }}>
                      <div className="image-wrapper">
                        <Card.Img
                          variant="top"
                          src={apt.photoUrl ? `${API_BASE_URL}${apt.photoUrl}` : "https://via.placeholder.com/300x200"}
                          style={{ height: 200, objectFit: "cover" }}
                          className={viewed ? "viewed-img" : ""}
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
            <p className="text-muted">Публичных объявлений нет.</p>
          )}
        </Row>
      </div>

      <style jsx>{`
        .apartments-card {
          overflow: hidden;
          border-radius: 12px;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .apartments-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 8px 18px rgba(0, 0, 0, 0.12);
        }

        .apartments-card.viewed {
          opacity: 0.72;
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