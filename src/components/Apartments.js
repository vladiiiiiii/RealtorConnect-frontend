import React, { useContext, useEffect, useMemo, useState } from "react";
import { Container, Row, Col, Card, Button, Alert } from "react-bootstrap";
import { AuthContext } from "../context/AuthContext";
import { FaHeart, FaRegHeart, FaMapMarkerAlt, FaRulerCombined } from "react-icons/fa";
import { toast } from "react-toastify";
import { Link, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import Login from "./Login";

import {
  API_BASE_URL,
  getViewedApartmentIds,
  getMyFavorites,
  addFavorite,
  removeFavorite,
} from "../services/api";

const normalizeList = (x) => {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  if (x.$values && Array.isArray(x.$values)) return x.$values;
  return [];
};

const Apartments = ({ refresh, filteredApartments }) => {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const [apartments, setApartments] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [viewedIds, setViewedIds] = useState(new Set());

  const [showLoginModal, setShowLoginModal] = useState(false);

  const isOwnApartment = (apartment) => {
    if (!user || !apartment) return false;

    const userId = Number(user.id);

    return (
      (apartment.realtorId !== null &&
        apartment.realtorId !== undefined &&
        Number(apartment.realtorId) === userId) ||
      (apartment.clientId !== null &&
        apartment.clientId !== undefined &&
        Number(apartment.clientId) === userId)
    );
  };

  const isViewed = (apartment) => {
    if (!apartment) return false;
    if (isOwnApartment(apartment)) return false;
    return viewedIds.has(Number(apartment.id));
  };

  const isFavorite = (id) => favoriteIds.has(Number(id));

  useEffect(() => {
    const fetchApartments = async () => {
      setLoading(true);
      setError(null);

      try {
        let fetched = [];

        if (filteredApartments !== null && filteredApartments !== undefined) {
          fetched = normalizeList(filteredApartments);
        } else {
          const res = await axios.get(`${API_BASE_URL}/api/apartments`);
          fetched = normalizeList(res.data);
        }

        if (!Array.isArray(fetched)) {
          throw new Error("Unexpected apartments format");
        }

        const available = fetched.filter(
          (a) => a.statusId === 1 && (a.realtorId !== null || a.clientId !== null)
        );

        setApartments(available);
      } catch (e) {
        console.error("Error fetching apartments:", e);
        setError("Не удалось загрузить данные о квартирах.");
      } finally {
        setLoading(false);
      }
    };

    fetchApartments();
  }, [refresh, filteredApartments]);

  useEffect(() => {
    const loadViewed = async () => {
      if (!(user && user.role === "Client")) {
        setViewedIds(new Set());
        return;
      }

      try {
        const res = await getViewedApartmentIds();
        const ids = normalizeList(res.data);
        setViewedIds(new Set(ids.map((id) => Number(id))));
      } catch (e) {
        console.error("Error loading viewed ids:", e);
        setViewedIds(new Set());
      }
    };

    loadViewed();
  }, [user, location.pathname]);

  useEffect(() => {
    const loadFavorites = async () => {
      if (!(user && user.role === "Client")) {
        setFavoriteIds(new Set());
        return;
      }

      try {
        const res = await getMyFavorites(user.id);
        const list = normalizeList(res.data);

        const ids = list
          .map((fav) => fav?.apartment?.id)
          .filter((x) => Number.isFinite(Number(x)))
          .map((x) => Number(x));

        setFavoriteIds(new Set(ids));
      } catch (e) {
        console.error("Error loading favorites:", e);
        setFavoriteIds(new Set());
      }
    };

    loadFavorites();
  }, [user, location.pathname]);

  const toggleFavorite = async (apartment) => {
    if (!user || user.role !== "Client") {
      setShowLoginModal(true);
      toast.error(
        "Пожалуйста, войдите как клиент, чтобы добавить квартиру в избранное.",
        { position: "top-right" }
      );
      return;
    }

    if (!apartment) return;

    if (isOwnApartment(apartment)) {
      toast.error("Нельзя добавить свою квартиру в избранное", {
        position: "top-right",
      });
      return;
    }

    const apartmentId = apartment.id;
    const idNum = Number(apartmentId);
    const favNow = favoriteIds.has(idNum);

    try {
      if (favNow) {
        await removeFavorite(user.id, apartmentId);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(idNum);
          return next;
        });
        toast.success("Квартира удалена из избранного!", {
          position: "top-right",
        });
      } else {
        await addFavorite(user.id, apartmentId);
        setFavoriteIds((prev) => new Set(prev).add(idNum));
        toast.success("Квартира добавлена в избранное!", {
          position: "top-right",
        });
      }
    } catch (e) {
      console.error("Favorite toggle error:", e);

      const serverMessage =
        e?.response?.data?.message ||
        e?.response?.data?.Message ||
        "";

      if (
        typeof serverMessage === "string" &&
        serverMessage.toLowerCase().includes("нельзя")
      ) {
        toast.error(serverMessage, { position: "top-right" });
      } else {
        toast.error("Ошибка при изменении статуса избранного", {
          position: "top-right",
        });
      }
    }
  };

  const emptyMessage = useMemo(() => {
    if (filteredApartments !== null && apartments.length === 0) {
      return "По вашему запросу квартиры не найдены.";
    }
    return "Нет доступных квартир.";
  }, [filteredApartments, apartments.length]);

  if (loading) {
    return (
      <Container className="my-5">
        <p style={{ color: "#6b7280" }}>Загрузка данных...</p>
      </Container>
    );
  }

  return (
    <Container fluid className="px-0">
      {error && <Alert variant="danger">{error}</Alert>}

      {apartments.length > 0 ? (
        <Row className="g-4">
          {apartments.map((apartment) => {
            const viewed = isViewed(apartment);
            const fav = isFavorite(apartment.id);

            return (
              <Col key={apartment.id} xs={12} sm={6} lg={4} xl={3}>
                <Link
                  to={`/apartments/${apartment.id}`}
                  style={{ textDecoration: "none" }}
                >
                  <Card className={`apartment-card ${viewed ? "viewed" : ""}`}>
                    <div className="apartment-image-wrap">
                      <Card.Img
                        variant="top"
                        src={
                          apartment.photoUrl
                            ? `${API_BASE_URL}${apartment.photoUrl}`
                            : "https://via.placeholder.com/600x400?text=Нет+фото"
                        }
                        alt={apartment.address}
                        className="apartment-image"
                      />

                      {viewed && <div className="viewed-badge">Просмотрено</div>}

                      {(!user || user.role === "Client") && (
                        <Button
                          variant="light"
                          className="favorite-btn"
                          onClick={(e) => {
                            e.preventDefault();
                            toggleFavorite(apartment);
                          }}
                          title={
                            fav
                              ? "Удалить из избранного"
                              : "Добавить в избранное"
                          }
                        >
                          {fav ? (
                            <FaHeart className="favorite-filled" />
                          ) : (
                            <FaRegHeart className="favorite-empty" />
                          )}
                        </Button>
                      )}
                    </div>

                    <Card.Body className="apartment-body">
                      <div className="apartment-price">
                        {Number(apartment.price || 0).toLocaleString()} ₽
                      </div>

                      <Card.Title className="apartment-title">
                        {apartment.rooms}-комн. квартира
                      </Card.Title>

                      <div className="apartment-address">
                        <FaMapMarkerAlt className="me-2" />
                        {apartment.address || "Адрес не указан"}
                      </div>

                      <div className="apartment-info-grid">
                        <div className="info-chip">
                          <strong>{apartment.area}</strong> м²
                        </div>
                        <div className="info-chip">
                          Этаж <strong>{apartment.floor}</strong>
                        </div>
                        <div className="info-chip">
                          {apartment.region?.name || "Регион не указан"}
                        </div>
                        <div className="info-chip">
                          {String(apartment.housingType || "").replace("_", " ")}
                        </div>
                      </div>
                    </Card.Body>
                  </Card>
                </Link>
              </Col>
            );
          })}
        </Row>
      ) : (
        <div className="empty-apartments-box">
          <FaRulerCombined className="empty-icon" />
          <h4>{emptyMessage}</h4>
          <p>Попробуйте изменить поиск или сбросить фильтры.</p>
        </div>
      )}

      <style>{`
        .apartment-card {
          height: 100%;
          border: 1px solid #e5e7eb;
          border-radius: 18px;
          overflow: hidden;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.05);
          background: #fff;
        }

        .apartment-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 14px 28px rgba(15, 23, 42, 0.12);
        }

        .apartment-card.viewed {
          opacity: 0.88;
        }

        .apartment-image-wrap {
          position: relative;
          overflow: hidden;
        }

        .apartment-image {
          width: 100%;
          height: 220px;
          object-fit: cover;
          transition: transform 0.25s ease;
        }

        .apartment-card:hover .apartment-image {
          transform: scale(1.03);
        }

        .viewed-badge {
          position: absolute;
          top: 12px;
          left: 12px;
          background: rgba(17, 24, 39, 0.75);
          color: #fff;
          font-size: 12px;
          font-weight: 700;
          padding: 6px 10px;
          border-radius: 999px;
        }

        .favorite-btn {
          position: absolute;
          top: 12px;
          right: 12px;
          width: 42px;
          height: 42px;
          border-radius: 50%;
          border: none;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
        }

        .favorite-empty {
          font-size: 20px;
          color: #6b7280;
        }

        .favorite-filled {
          font-size: 20px;
          color: #ef4444;
        }

        .apartment-body {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .apartment-price {
          font-size: 1.25rem;
          font-weight: 800;
          color: #111827;
        }

        .apartment-title {
          margin: 0;
          font-size: 1rem;
          font-weight: 700;
          color: #111827;
        }

        .apartment-address {
          color: #4b5563;
          font-size: 0.95rem;
          line-height: 1.5;
          min-height: 44px;
        }

        .apartment-info-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .info-chip {
          background: #f8fafc;
          border: 1px solid #e5e7eb;
          border-radius: 999px;
          padding: 7px 12px;
          font-size: 0.88rem;
          color: #374151;
        }

        .empty-apartments-box {
          border: 1px solid #e5e7eb;
          border-radius: 18px;
          background: #fff;
          padding: 40px 20px;
          text-align: center;
          color: #6b7280;
        }

        .empty-apartments-box h4 {
          color: #111827;
          margin-bottom: 10px;
          font-weight: 700;
        }

        .empty-icon {
          font-size: 32px;
          margin-bottom: 14px;
          color: #9ca3af;
        }
      `}</style>

      {showLoginModal && (
        <Login
          show={showLoginModal}
          onHide={() => setShowLoginModal(false)}
          welcomeMessage="Пожалуйста, войдите в систему, чтобы добавить квартиры в избранное."
          handleClose={() => setShowLoginModal(false)}
          navigate={navigate}
        />
      )}
    </Container>
  );
};

export default Apartments;