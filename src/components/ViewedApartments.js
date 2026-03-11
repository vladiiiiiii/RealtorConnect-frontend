import React, { useContext, useEffect, useMemo, useState } from "react";
import { Container, Alert, Card, Row, Col, Button } from "react-bootstrap";
import { Link } from "react-router-dom";
import { FaHeart, FaRegHeart } from "react-icons/fa";
import { AuthContext } from "../context/AuthContext";
import {
  API_BASE_URL,
  getApartments,
  getViewedApartmentIds,
  getMyFavorites,
  addFavorite,
  removeFavorite,
} from "../services/api";
import { toast } from "react-toastify";

const normalizeList = (x) => {
  if (!x) return [];
  if (Array.isArray(x)) return x;
  if (x.$values && Array.isArray(x.$values)) return x.$values;
  return [];
};

const ViewedApartments = () => {
  const { user } = useContext(AuthContext);

  const [apartments, setApartments] = useState([]);
  const [viewedIds, setViewedIds] = useState(new Set());
  const [favoriteIds, setFavoriteIds] = useState(new Set());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isOwnApartment = (apt) => {
    if (!user || !apt) return false;

    const userId = Number(user.id);

    return (
      (apt.realtorId !== null &&
        apt.realtorId !== undefined &&
        Number(apt.realtorId) === userId) ||
      (apt.clientId !== null &&
        apt.clientId !== undefined &&
        Number(apt.clientId) === userId)
    );
  };

  const viewedApartments = useMemo(() => {
    return apartments.filter(
      (apt) => viewedIds.has(Number(apt.id)) && !isOwnApartment(apt)
    );
  }, [apartments, viewedIds, user]);

  useEffect(() => {
    const fetchData = async () => {
      if (!user || user.role !== "Client") {
        setError("Эта страница доступна только клиенту.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const [apartmentsRes, viewedRes] = await Promise.all([
          getApartments(),
          getViewedApartmentIds(),
        ]);

        const allApartments = normalizeList(apartmentsRes.data);
        const ids = normalizeList(viewedRes.data).map((id) => Number(id));

        setApartments(allApartments);
        setViewedIds(new Set(ids));

        try {
          const favRes = await getMyFavorites(user.id);
          const favList = normalizeList(favRes.data);

          const favApartmentIds = favList
            .map((fav) => fav?.apartment?.id)
            .filter((id) => Number.isFinite(Number(id)))
            .map((id) => Number(id));

          setFavoriteIds(new Set(favApartmentIds));
        } catch (e) {
          console.error("Error loading favorites:", e);
          setFavoriteIds(new Set());
        }
      } catch (err) {
        console.error("Error loading viewed apartments:", err);
        setError("Не удалось загрузить просмотренные квартиры.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user]);

  const toggleFavorite = async (apt) => {
    if (!user || user.role !== "Client") {
      toast.error("Войдите как клиент, чтобы работать с избранным.");
      return;
    }

    if (!apt) return;

    if (isOwnApartment(apt)) {
      toast.error("Нельзя добавить свою квартиру в избранное", {
        position: "top-right",
      });
      return;
    }

    const idNum = Number(apt.id);
    const isFav = favoriteIds.has(idNum);

    try {
      if (isFav) {
        await removeFavorite(user.id, apt.id);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(idNum);
          return next;
        });
        toast.success("Удалено из избранного");
      } else {
        await addFavorite(user.id, apt.id);
        setFavoriteIds((prev) => new Set(prev).add(idNum));
        toast.success("Добавлено в избранное");
      }
    } catch (err) {
      console.error("Favorite error:", err);

      const serverMessage =
        err?.response?.data?.message ||
        err?.response?.data?.Message ||
        "";

      if (
        typeof serverMessage === "string" &&
        serverMessage.toLowerCase().includes("нельзя")
      ) {
        toast.error(serverMessage, { position: "top-right" });
      } else {
        toast.error("Ошибка при работе с избранным");
      }
    }
  };

  if (loading) {
    return (
      <Container className="my-5">
        <p className="text-muted">Загрузка просмотренных квартир...</p>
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

  return (
    <Container className="my-5">
      <h1 className="mb-4" style={{ textAlign: "center" }}>
        Просмотренные квартиры
      </h1>

      {viewedApartments.length === 0 ? (
        <Alert variant="light" className="border text-center">
          У вас пока нет просмотренных квартир.
        </Alert>
      ) : (
        <Row>
          {viewedApartments.map((apt) => {
            const isFav = favoriteIds.has(Number(apt.id));
            const isViewed =
              viewedIds.has(Number(apt.id)) && !isOwnApartment(apt);

            return (
              <Col key={apt.id} xs={12} sm={6} md={4} lg={3} className="mb-4">
                <Link
                  to={`/apartments/${apt.id}`}
                  style={{ textDecoration: "none" }}
                >
                  <Card
                    className={`apartments-card ${isViewed ? "viewed" : ""}`}
                    style={{ height: "100%" }}
                  >
                    <div className="image-wrapper">
                      <Card.Img
                        variant="top"
                        src={
                          apt.photoUrl
                            ? `${API_BASE_URL}${apt.photoUrl}`
                            : "https://via.placeholder.com/300x200?text=Нет+фото"
                        }
                        style={{ height: 220, objectFit: "cover" }}
                        className={isViewed ? "viewed-img" : ""}
                      />

                      {isViewed && (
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
                        {apt.rooms}-комн. квартира
                      </Card.Title>

                      <Card.Text
                        className="flex-grow-1"
                        style={{ color: "#374151", fontSize: "0.95rem" }}
                      >
                        <strong>Адрес:</strong> {apt.address}
                        <br />
                        <strong>Площадь:</strong> {apt.area} м²
                        <br />
                        <strong>Этаж:</strong> {apt.floor}
                        <br />
                        <strong>Цена:</strong>{" "}
                        {Number(apt.price || 0).toLocaleString()} ₽
                      </Card.Text>

                      <div className="d-flex justify-content-end">
                        <Button
                          variant="link"
                          className="p-0 favorite-button"
                          onClick={(e) => {
                            e.preventDefault();
                            toggleFavorite(apt);
                          }}
                          title={
                            isFav
                              ? "Удалить из избранного"
                              : "Добавить в избранное"
                          }
                        >
                          {isFav ? (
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
                    </Card.Body>
                  </Card>
                </Link>
              </Col>
            );
          })}
        </Row>
      )}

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

        .viewed-img {
          filter: grayscale(35%);
          transition: filter 0.2s ease, transform 0.25s ease;
        }

        .apartments-card:hover .viewed-img {
          filter: grayscale(15%);
          transform: scale(1.03);
        }

        .apartments-card:hover .card-img-top {
          transform: scale(1.03);
        }

        .card-img-top {
          transition: transform 0.25s ease;
        }

        .image-wrapper {
          position: relative;
          overflow: hidden;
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
    </Container>
  );
};

export default ViewedApartments;