// src/components/PublicProfile.jsx
import React, { useContext, useEffect, useMemo, useState } from "react";
import { Container, Row, Col, Alert, Image, Button, Card } from "react-bootstrap";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import { FaHeart, FaRegHeart } from "react-icons/fa";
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
} from "../services/api";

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

  // ✅ просмотрено / избранное (текущего клиента)
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [viewedIds, setViewedIds] = useState(new Set());

  // ✅ запрет перехода в свой публичный профиль
  useEffect(() => {
    if (!user || !profileId) return;
    if (Number(user.id) === Number(profileId)) {
      navigate("/profile", { replace: true });
    }
  }, [user, profileId, navigate]);

  // ✅ загрузка профиля
  useEffect(() => {
    const load = async () => {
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

    load();
  }, [type, profileId]);

  // ✅ viewed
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

  // ✅ favorites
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

  // ⚠️ телефон появится ТОЛЬКО если бэк отдаёт Phone (см. ниже что добавить)
  const phone = useMemo(() => data?.phone || "—", [data]);

  const photoSrc = useMemo(() => {
    return data?.photoUrl
      ? `${API_BASE_URL}${data.photoUrl}`
      : "https://via.placeholder.com/300x400?text=No+Photo";
  }, [data]);

  const apartments = useMemo(() => {
    const a = data?.apartments?.$values || data?.apartments || [];
    return Array.isArray(a) ? a : [];
  }, [data]);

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
              <div style={{ fontSize: "1.8rem", fontWeight: 700, color: "#111827" }}>
                {fullName}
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

              <div>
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
                        src={
                        apt.photoUrl
                            ? `${API_BASE_URL}${apt.photoUrl}`
                            : "https://via.placeholder.com/300x200"
                        }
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

                        {/* сердце снизу */}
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