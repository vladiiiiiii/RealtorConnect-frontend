// src/components/Apartments.js
import React, { useContext, useEffect, useMemo, useState } from "react";
import { Container, Row, Col, Card, Button, Alert } from "react-bootstrap";
import { AuthContext } from "../context/AuthContext";
import { FaHeart, FaRegHeart } from "react-icons/fa";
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

  // ---------- Load apartments ----------
  useEffect(() => {
    const fetchApartments = async () => {
      setLoading(true);
      setError(null);

      try {
        let fetched = [];

        if (filteredApartments) {
          fetched = filteredApartments.$values || filteredApartments;
        } else {
          const res = await axios.get(`${API_BASE_URL}/api/apartments`);
          fetched = res.data?.$values || res.data;
        }

        if (!Array.isArray(fetched)) throw new Error("Unexpected apartments format");

        // только публичные + есть владелец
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

  // ---------- Viewed history ----------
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

    // ✅ важно: обновляем при смене пути (вернулся из деталей -> стало серым)
    loadViewed();
  }, [user, location.pathname]);

  // ---------- Favorites (одним запросом) ----------
  useEffect(() => {
    const loadFavorites = async () => {
      if (!(user && user.role === "Client")) {
        setFavoriteIds(new Set());
        return;
      }

      try {
        const res = await getMyFavorites(user.id);
        const list = res.data?.$values || res.data || [];

        // у тебя: favoritesData.map(fav => fav.apartment)
        const ids = list
          .map((fav) => fav?.apartment?.id)
          .filter((x) => Number.isFinite(Number(x)))
          .map(Number);

        setFavoriteIds(new Set(ids));
      } catch {
        setFavoriteIds(new Set());
      }
    };

    loadFavorites();
  }, [user, location.pathname]);

  const isViewed = (id) => viewedIds.has(Number(id));
  const isFavorite = (id) => favoriteIds.has(Number(id));

  const toggleFavorite = async (apartmentId) => {
    if (!user || user.role !== "Client") {
      setShowLoginModal(true);
      toast.error("Пожалуйста, войдите как клиент, чтобы добавить квартиру в избранное.", {
        position: "top-right",
      });
      return;
    }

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
        toast.success("Квартира удалена из избранного!", { position: "top-right" });
      } else {
        await addFavorite(user.id, apartmentId);
        setFavoriteIds((prev) => new Set(prev).add(idNum));
        toast.success("Квартира добавлена в избранное!", { position: "top-right" });
      }
    } catch (e) {
      console.error("Favorite toggle error:", e);
      toast.error("Ошибка при изменении статуса избранного", { position: "top-right" });
    }
  };

  if (loading) {
    return (
      <Container className="my-5">
        <p>Загрузка данных...</p>
      </Container>
    );
  }

  return (
    <Container className="my-5">
      {error && <Alert variant="danger">{error}</Alert>}

      <Row>
        {apartments.length > 0 ? (
          apartments.map((apartment) => {
            const viewed = isViewed(apartment.id);
            const fav = isFavorite(apartment.id);

            return (
              <Col key={apartment.id} xs={12} sm={6} md={4} lg={3} className="mb-4">
                <Link to={`/apartments/${apartment.id}`} style={{ textDecoration: "none" }}>
                  <Card className={`apartments-card ${viewed ? "viewed" : ""}`} style={{ height: "100%" }}>
<div className="image-wrapper">
  <Card.Img
    variant="top"
    src={
      apartment.photoUrl
        ? `${API_BASE_URL}${apartment.photoUrl}`
        : "https://via.placeholder.com/300x200"
    }
    alt={apartment.address}
    style={{ height: 200, objectFit: "cover" }}
    className={viewed ? "viewed-img" : ""}
  />

  {viewed && <div className="viewed-badge">Просмотрено</div>}
</div>

                    <Card.Body className="d-flex flex-column">
                      <Card.Text className="flex-grow-1">
                        <strong>
                          {apartment.rooms} {apartment.rooms > 1 ? "комнатная" : "комнатная"} квартира
                        </strong>
                        <br />
                        Комнаты: {apartment.rooms}
                        <br />
                        Площадь: {apartment.area} м²
                        <br />
                        Цена: {Number(apartment.price).toLocaleString()} ₽
                        <br />
                        Адрес: {apartment.address}
                      </Card.Text>

                      {/* ✅ Сердечко внизу карточки */}
                      {(!user || user.role === "Client") && (
                        <div className="d-flex justify-content-end">
                          <Button
                            variant="link"
                            onClick={(e) => {
                              e.preventDefault();
                              toggleFavorite(apartment.id);
                            }}
                            className="p-0 favorite-button"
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
          <p>Нет доступных квартир.</p>
        )}
      </Row>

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

        /* ✅ просмотренные */
        .apartments-card.viewed {
          opacity: 0.72;
        }
        .viewed-img {
          filter: grayscale(35%);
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