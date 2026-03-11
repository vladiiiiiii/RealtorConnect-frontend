import React, { useState, useEffect, useContext, useMemo } from "react";
import { Container, Row, Col, Card, Button } from "react-bootstrap";
import { AuthContext } from "../context/AuthContext";
import { FaHeart, FaHome } from "react-icons/fa";
import { toast } from "react-toastify";
import { Link, useLocation } from "react-router-dom";

import {
  API_BASE_URL,
  getMyFavorites,
  removeFavorite,
  getViewedApartmentIds,
} from "../services/api";

const Favorites = () => {
  const { user } = useContext(AuthContext);
  const location = useLocation();

  const [favorites, setFavorites] = useState([]);
  const [viewedIds, setViewedIds] = useState(new Set());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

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

  useEffect(() => {
    const fetchFavorites = async () => {
      if (!user || user.role !== "Client") {
        setError("Пожалуйста, войдите как клиент, чтобы просмотреть избранное.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const response = await getMyFavorites(user.id);
        const favoritesData = response.data?.$values || response.data || [];

        const apartments = favoritesData
          .map((fav) => fav.apartment)
          .filter(Boolean)
          .filter((apartment) => !isOwnApartment(apartment));

        setFavorites(apartments);
      } catch (err) {
        console.error("Error fetching favorites:", err);
        setError("Не удалось загрузить избранное");
      } finally {
        setLoading(false);
      }
    };

    fetchFavorites();
  }, [user]);

  useEffect(() => {
    const loadViewed = async () => {
      if (!(user && user.role === "Client")) {
        setViewedIds(new Set());
        return;
      }

      try {
        const res = await getViewedApartmentIds();
        const ids = res.data?.$values || res.data;
        const arr = Array.isArray(ids) ? ids.map(Number) : [];
        setViewedIds(new Set(arr));
      } catch (e) {
        console.error("Error loading viewed ids:", e);
        setViewedIds(new Set());
      }
    };

    loadViewed();
  }, [user, location.pathname]);

  const removeFromFavorites = async (apartmentId) => {
    try {
      await removeFavorite(user.id, apartmentId);
      setFavorites((prev) => prev.filter((fav) => fav.id !== apartmentId));
      toast.success("Квартира удалена из избранного!", { position: "top-right" });
    } catch (err) {
      console.error("Error removing from favorites:", err);
      toast.error("Ошибка при удалении из избранного", { position: "top-right" });
    }
  };

  if (loading) {
    return (
      <Container className="my-5 text-center">
        <p className="text-muted">Загрузка...</p>
      </Container>
    );
  }

  if (error) {
    return (
      <Container className="my-5 text-center">
        <p className="text-danger">{error}</p>
      </Container>
    );
  }

  return (
    <Container className="my-5">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="favorites-title">Избранное</h1>
        <Link to="/">
          <Button className="home-button">
            <FaHome className="me-2" /> На главную
          </Button>
        </Link>
      </div>

      {favorites.length === 0 ? (
        <div className="empty-state">
          <p>У вас нет избранных квартир.</p>
          <Link to="/">
            <Button className="explore-button">Найти квартиры</Button>
          </Link>
        </div>
      ) : (
        <Row>
          {favorites.map((apartment) => {
            const isViewed =
              viewedIds.has(Number(apartment.id)) && !isOwnApartment(apartment);

            return (
              <Col key={apartment.id} xs={12} sm={6} md={4} lg={3} className="mb-4">
                <Link to={`/apartments/${apartment.id}`} className="card-link">
                  <Card className={`apartment-card ${isViewed ? "viewed" : ""}`}>
                    <div className="image-wrapper">
                      <Card.Img
                        variant="top"
                        src={
                          apartment.photoUrl
                            ? `${API_BASE_URL}${apartment.photoUrl}`
                            : "https://via.placeholder.com/300x200?text=Нет+фото"
                        }
                        alt={apartment.address}
                        className={`apartment-image ${isViewed ? "viewed-img" : ""}`}
                      />

                      {isViewed && <div className="viewed-badge">Просмотрено</div>}
                    </div>

                    <Card.Body className="card-body">
                      <div className="card-details">
                        <h5 className="card-title">{apartment.rooms}-комнатная квартира</h5>
                        <p className="card-address">{apartment.address}</p>
                        <p className="card-price">
                          {Number(apartment.price).toLocaleString()} ₽
                        </p>
                        <p className="card-area">Площадь: {apartment.area} м²</p>
                      </div>

                      <Button
                        className="favorite-button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          removeFromFavorites(apartment.id);
                        }}
                      >
                        <FaHeart className="me-2" /> Удалить из избранного
                      </Button>
                    </Card.Body>
                  </Card>
                </Link>
              </Col>
            );
          })}
        </Row>
      )}

      <style jsx>{`
        .favorites-title {
          font-size: 1.75rem;
          font-weight: 600;
          color: #2d3748;
        }

        .home-button {
          background-color: #e2e8f0;
          border: none;
          padding: 0.5rem 1rem;
          font-size: 0.95rem;
          font-weight: 500;
          border-radius: 8px;
          color: #4a5568;
          transition: background-color 0.3s ease, transform 0.2s ease;
        }

        .home-button:hover {
          background-color: #cbd5e0;
          transform: translateY(-2px);
        }

        .empty-state {
          text-align: center;
          padding: 3rem 0;
          background-color: #f7fafc;
          border-radius: 12px;
        }

        .empty-state p {
          font-size: 1.1rem;
          color: #718096;
          margin-bottom: 1.5rem;
        }

        .explore-button {
          background-color: #1a73e8;
          border: none;
          padding: 0.75rem 1.5rem;
          font-size: 1rem;
          font-weight: 500;
          border-radius: 8px;
          transition: background-color 0.3s ease, transform 0.2s ease;
        }

        .explore-button:hover {
          background-color: #1557b0;
          transform: translateY(-2px);
        }

        .card-link {
          text-decoration: none;
          color: inherit;
        }

        .apartment-card {
          border: none;
          border-radius: 12px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
          transition: transform 0.3s ease, box-shadow 0.3s ease;
          height: 100%;
          overflow: hidden;
        }

        .apartment-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 6px 16px rgba(0, 0, 0, 0.1);
        }

        .image-wrapper {
          position: relative;
        }

        .apartment-image {
          height: 180px;
          object-fit: cover;
          border-radius: 12px 12px 0 0;
        }

        .apartment-card.viewed {
          opacity: 0.78;
        }

        .viewed-img {
          filter: grayscale(35%);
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

        .card-body {
          padding: 1rem;
        }

        .card-details {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          margin-bottom: 1rem;
        }

        .card-title {
          font-size: 1.1rem;
          font-weight: 600;
          color: #2d3748;
          margin-bottom: 0.25rem;
        }

        .card-address {
          font-size: 0.9rem;
          color: #718096;
          margin-bottom: 0.25rem;
        }

        .card-price {
          font-size: 1rem;
          font-weight: 600;
          color: #1a73e8;
          margin-bottom: 0.25rem;
        }

        .card-area {
          font-size: 0.9rem;
          color: #4a5568;
        }

        .favorite-button {
          background-color: transparent;
          border: 1px solid #e2e8f0;
          padding: 0.5rem 1rem;
          font-size: 0.9rem;
          font-weight: 500;
          border-radius: 8px;
          color: #e53e3e;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.3s ease;
        }

        .favorite-button:hover {
          border-color: rgb(224, 138, 138);
          background-color: rgb(43, 38, 38);
          transform: translateY(-2px);
        }

        @media (max-width: 768px) {
          .favorites-title {
            font-size: 1.5rem;
          }

          .home-button {
            padding: 0.5rem 0.75rem;
            font-size: 0.9rem;
          }

          .apartment-image {
            height: 150px;
          }

          .card-title,
          .card-address,
          .card-price,
          .card-area {
            font-size: 0.85rem;
          }

          .favorite-button {
            font-size: 0.85rem;
            padding: 0.5rem 0.75rem;
          }
        }
      `}</style>
    </Container>
  );
};

export default Favorites;