import React, { useContext, useEffect, useState } from "react";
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

        if (filteredApartments) {
          fetched = filteredApartments.$values || filteredApartments;
        } else {
          const res = await axios.get(`${API_BASE_URL}/api/apartments`);
          fetched = res.data?.$values || res.data;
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
        const ids = res.data?.$values || res.data;
        setViewedIds(
          new Set(Array.isArray(ids) ? ids.map((id) => Number(id)) : [])
        );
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
        const list = res.data?.$values || res.data || [];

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
            const viewed = isViewed(apartment);
            const fav = isFavorite(apartment.id);

            return (
              <Col
                key={apartment.id}
                xs={12}
                sm={6}
                md={4}
                lg={3}
                className="mb-4"
              >
                <Link
                  to={`/apartments/${apartment.id}`}
                  style={{ textDecoration: "none" }}
                >
                  <Card
                    className={`apartments-card ${viewed ? "viewed" : ""}`}
                    style={{ height: "100%" }}
                  >
                    <div className="image-wrapper">
                      <Card.Img
                        variant="top"
                        src={
                          apartment.photoUrl
                            ? `${API_BASE_URL}${apartment.photoUrl}`
                            : "https://via.placeholder.com/300x200?text=Нет+фото"
                        }
                        alt={apartment.address}
                        style={{ height: 220, objectFit: "cover" }}
                        className={viewed ? "viewed-img" : ""}
                      />

                      {viewed && (
                        <div className="viewed-badge">Просмотрено</div>
                      )}
                    </div>

                    <Card.Body className="d-flex flex-column">
                      <Card.Title
                        style={{
                          fontSize: "1rem",
                          color: "#111827",
                          fontWeight: 600,
                        }}
                      >
                        {apartment.rooms}-комн. квартира
                      </Card.Title>

                      <Card.Text
                        className="flex-grow-1"
                        style={{ color: "#374151", fontSize: "0.95rem" }}
                      >
                        <strong>Регион:</strong> {apartment.region?.name || "Не указан"}
                        <br />
                        <strong>Адрес:</strong> {apartment.address}
                        <br />
                        <strong>Площадь:</strong> {apartment.area} м²
                        <br />
                        <strong>Этаж:</strong> {apartment.floor}
                        <br />
                        <strong>Цена:</strong>{" "}
                        {Number(apartment.price || 0).toLocaleString()} ₽
                      </Card.Text>

                      {(!user || user.role === "Client") && (
                        <div className="d-flex justify-content-end">
                          <Button
                            variant="link"
                            onClick={(e) => {
                              e.preventDefault();
                              toggleFavorite(apartment);
                            }}
                            className="p-0 favorite-button"
                            title={
                              fav
                                ? "Удалить из избранного"
                                : "Добавить в избранное"
                            }
                          >
                            {fav ? (
                              <FaHeart
                                size={24}
                                className="favorite-icon favorite-icon-filled"
                              />
                            ) : (
                              <FaRegHeart
                                size={24}
                                className="favorite-icon favorite-icon-empty"
                              />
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
          transition: transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
          border: 1px solid #e5e7eb;
        }

        .apartments-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 10px 22px rgba(0, 0, 0, 0.12);
        }

        .apartments-card.viewed {
          opacity: 0.82;
        }

        .image-wrapper {
          position: relative;
          overflow: hidden;
        }

        .card-img-top {
          transition: transform 0.25s ease;
        }

        .apartments-card:hover .card-img-top {
          transform: scale(1.03);
        }

        .viewed-img {
          filter: grayscale(35%);
          transition: filter 0.2s ease, transform 0.25s ease;
        }

        .apartments-card:hover .viewed-img {
          filter: grayscale(15%);
          transform: scale(1.03);
        }

        .viewed-badge {
          position: absolute;
          left: 10px;
          top: 10px;
          background: rgba(17, 24, 39, 0.68);
          color: #fff;
          font-size: 12px;
          font-weight: 600;
          padding: 6px 10px;
          border-radius: 999px;
          backdrop-filter: blur(2px);
          pointer-events: none;
          z-index: 2;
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