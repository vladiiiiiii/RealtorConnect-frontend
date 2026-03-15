import React, { useState, useEffect, useContext, useMemo } from "react";
import { Image, Container, Row, Col, Button, Alert, Spinner, Badge } from "react-bootstrap";
import { useParams, useNavigate, Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { useChat } from "../context/ChatContext.js";
import {
  FaHeart,
  FaRegHeart,
  FaArrowLeft,
  FaMapMarkerAlt,
} from "react-icons/fa";
import { toast } from "react-toastify";
import axios from "axios";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Tooltip,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

import { addApartmentView, API_BASE_URL } from "../services/api";

const FALLBACK_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="600" height="400">
      <rect width="100%" height="100%" fill="#e5e7eb"/>
      <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle"
            font-family="Arial" font-size="24" fill="#6b7280">
        Нет фото
      </text>
    </svg>
  `);

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const ApartmentDetails = () => {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const { toggleChat, setSelectedChat } = useChat();
  const navigate = useNavigate();

  const [apartment, setApartment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mapTilesError, setMapTilesError] = useState(false);
  const [error, setError] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);

  const isOwnApartment = () => {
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
    const fetchApartment = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await axios.get(`${API_BASE_URL}/api/apartments/${id}`);

        if (response.data) {
          setApartment(response.data);
        } else {
          throw new Error("Apartment not found");
        }
      } catch (err) {
        console.error("Error fetching apartment:", err);
        setError("Не удалось загрузить данные о квартире.");
      } finally {
        setLoading(false);
      }
    };

    fetchApartment();
  }, [id]);

  useEffect(() => {
    if (user && user.role === "Client" && apartment && !isOwnApartment()) {
      addApartmentView(id).catch((err) => {
        console.log(
          "View history error (ignored):",
          err?.response?.data || err.message
        );
      });
    }
  }, [id, user, apartment]);

  useEffect(() => {
    const checkFavorite = async () => {
      if (user && user.role === "Client") {
        try {
          const response = await axios.get(
            `${API_BASE_URL}/api/Clients/${user.id}/Favorites/${id}/is-favorite`,
            {
              headers: {
                Authorization: `Bearer ${user.token}`,
              },
            }
          );
          setIsFavorite(response.data);
        } catch (err) {
          console.error("Error checking favorite status:", err);
        }
      }
    };

    if (user && user.role === "Client") {
      checkFavorite();
    }
  }, [id, user]);

  const handleContact = () => {
    if (!user) {
      toast.error("Пожалуйста, авторизуйтесь, чтобы связаться.", {
        position: "top-right",
      });
      return;
    }

    if (
      user.role === "Realtor" &&
      Number(user.id) === Number(apartment.realtorId)
    ) {
      toast.info("Вы не можете отправить сообщение самому себе.", {
        position: "top-right",
      });
      return;
    }

    if (
      user.role === "Client" &&
      Number(user.id) === Number(apartment.clientId)
    ) {
      toast.info("Вы не можете отправить сообщение самому себе.", {
        position: "top-right",
      });
      return;
    }

    const receiverId = apartment.realtorId
      ? apartment.realtorId
      : apartment.clientId;

    const receiverType = apartment.realtorId ? "Realtor" : "Client";

    const receiverName = apartment.realtorId
      ? `${apartment.realtor?.firstName || "Неизвестный"} ${
          apartment.realtor?.lastName || ""
        }`.trim()
      : `${apartment.client?.firstName || "Неизвестный"} ${
          apartment.client?.lastName || ""
        }`.trim();

    if (!receiverId || !receiverName || !receiverType) {
      toast.error("Некорректные данные для создания чата.", {
        position: "top-right",
      });
      return;
    }

    setSelectedChat({
      receiverId,
      receiverName,
      receiverType,
    });

    toggleChat();
  };

  const toggleFavorite = async () => {
    if (!user || user.role !== "Client") {
      toast.error(
        "Пожалуйста, войдите как клиент, чтобы добавить квартиру в избранное.",
        {
          position: "top-right",
        }
      );
      return;
    }

    if (isOwnApartment()) {
      toast.error("Нельзя добавить свою квартиру в избранное", {
        position: "top-right",
      });
      return;
    }

    try {
      if (isFavorite) {
        await axios.delete(
          `${API_BASE_URL}/api/Clients/${user.id}/Favorites/${id}`,
          {
            headers: {
              Authorization: `Bearer ${user.token}`,
            },
          }
        );

        setIsFavorite(false);

        toast.success("Квартира удалена из избранного!", {
          position: "top-right",
        });
      } else {
        await axios.post(
          `${API_BASE_URL}/api/Clients/${user.id}/Favorites/${id}`,
          {},
          {
            headers: {
              Authorization: `Bearer ${user.token}`,
            },
          }
        );

        setIsFavorite(true);

        toast.success("Квартира добавлена в избранное!", {
          position: "top-right",
        });
      }
    } catch (err) {
      console.error("Error toggling favorite:", err);

      const serverMessage =
        err?.response?.data?.message || err?.response?.data?.Message || "";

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

  const ownerLink = useMemo(() => {
    if (!apartment) return null;
    return apartment.realtorId
      ? `/public/realtor/${apartment.realtorId}`
      : apartment.clientId
      ? `/public/client/${apartment.clientId}`
      : null;
  }, [apartment]);

  const ownerName = useMemo(() => {
    if (!apartment) return "";

    return apartment.realtorId
      ? `${apartment.realtor?.firstName || "Неизвестный"} ${
          apartment.realtor?.lastName || ""
        }`.trim()
      : apartment.clientId
      ? `${apartment.client?.firstName || "Неизвестный"} ${
          apartment.client?.lastName || ""
        }`.trim()
      : "Контактное лицо не указано";
  }, [apartment]);

  const ownerPhone = useMemo(() => {
    if (!apartment) return "—";

    return apartment.realtorId
      ? apartment.realtor?.phone || "Не указан"
      : apartment.clientId
      ? apartment.client?.phone || "Не указан"
      : "—";
  }, [apartment]);

  const ownerAvatarSrc = useMemo(() => {
    if (!apartment) return FALLBACK_IMAGE;

    const ownerPhoto = apartment.realtorId
      ? apartment.realtor?.photoUrl
      : apartment.clientId
      ? apartment.client?.photoUrl
      : null;

    return ownerPhoto ? `${API_BASE_URL}${ownerPhoto}` : FALLBACK_IMAGE;
  }, [apartment]);

  const lat =
    apartment?.latitude !== null && apartment?.latitude !== undefined
      ? Number(apartment.latitude)
      : null;

  const lon =
    apartment?.longitude !== null && apartment?.longitude !== undefined
      ? Number(apartment.longitude)
      : null;

  const hasCoordinates =
    lat !== null &&
    lon !== null &&
    !isNaN(lat) &&
    !isNaN(lon) &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180;

  const mapPosition = hasCoordinates ? [lat, lon] : null;

  const mapLabelText = [apartment?.region?.name, apartment?.address]
    .filter(Boolean)
    .join(", ");

  const osmSearchText = (() => {
    const raw = String(apartment?.address || "")
      .replace(/\bг\.\s*/gi, "")
      .replace(/\bгород\s+/gi, "")
      .replace(/\bул\.\s*/gi, "")
      .replace(/\bулица\s+/gi, "")
      .replace(/\bд\.\s*/gi, "")
      .trim();

    if (/челябинск/i.test(raw)) return raw;
    return `Челябинск, ${raw}`;
  })();

  const osmUrl = `https://www.openstreetmap.org/search?query=${encodeURIComponent(
    osmSearchText
  )}`;

  const isCompleted = Boolean(apartment?.isCompleted);

  if (loading) {
    return (
      <Container className="my-5 text-center">
        <Spinner animation="border" role="status" />
        <p className="text-muted mt-3">Загрузка...</p>
      </Container>
    );
  }

  if (error || !apartment) {
    return (
      <Container className="my-5">
        <Alert variant="danger">{error || "Квартира не найдена."}</Alert>
      </Container>
    );
  }

  return (
    <Container className="my-5">
      <Button
        variant="link"
        onClick={() => navigate(-1)}
        className="mb-4 text-muted p-0"
        style={{ textDecoration: "none", fontSize: "1rem" }}
      >
        <FaArrowLeft className="me-2" /> Назад
      </Button>

        <div className="title-row">
          <h1 className="apartment-title">
            {apartment.rooms}-комнатная квартира
          </h1>

          {isCompleted && (
            <span className="completed-inline-badge">Завершено</span>
          )}
        </div>

      <Row className="mb-4">
        <Col md={6}>
          <div className={`image-wrapper ${isCompleted ? "completed-image-wrapper" : ""}`}>
            <img
              src={
                apartment.photoUrl
                  ? `${API_BASE_URL}${apartment.photoUrl}`
                  : FALLBACK_IMAGE
              }
              alt={apartment.address}
              className={`apartment-image ${isCompleted ? "completed-image" : ""}`}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_IMAGE;
              }}
            />
            {isCompleted && <div className="completed-badge-image">ЗАВЕРШЕНО</div>}
          </div>
        </Col>

        <Col md={6} className="d-flex flex-column justify-content-between">
          <div>
            <h1 className="apartment-title">
              {apartment.rooms}-комнатная квартира
            </h1>

            <h2 className="apartment-price">
              {Number(apartment.price || 0).toLocaleString()} ₽
            </h2>

            <p className="apartment-address">{apartment.address}</p>

            <div className="apartment-specs">
              <div className="spec-item">
                <span className="spec-label">Регион:</span>
                <span>{apartment.region?.name || "Не указан"}</span>
              </div>

              <div className="spec-item">
                <span className="spec-label">Площадь:</span>
                <span>{apartment.area} м²</span>
              </div>

              <div className="spec-item">
                <span className="spec-label">Этаж:</span>
                <span>{apartment.floor}</span>
              </div>

              <div className="spec-item">
                <span className="spec-label">Комнаты:</span>
                <span>{apartment.rooms}</span>
              </div>

              <div className="spec-item">
                <span className="spec-label">Тип жилья:</span>
                <span>{String(apartment.housingType || "").replaceAll("_", " ")}</span>
              </div>

              <div className="spec-item">
                <span className="spec-label">Статус видимости:</span>
                <span>
                  <Badge bg={apartment.statusId === 1 ? "success" : "secondary"}>
                    {apartment.status?.name || "—"}
                  </Badge>
                </span>
              </div>

              <div className={`spec-item ${isCompleted ? "completed-spec-item" : ""}`}>
                <span className="spec-label">Объявление:</span>
                <span className={isCompleted ? "completed-text" : ""}>
                  {isCompleted ? "Завершено" : "Активно"}
                </span>
              </div>

              {isCompleted && (
                <div className="spec-item completed-spec-item">
                  <span className="spec-label">Дата завершения:</span>
                  <span className="completed-text">
                    {apartment.completedAtUtc
                      ? new Date(apartment.completedAtUtc).toLocaleDateString()
                      : "Не указана"}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="action-buttons">
            <Button className="contact-button" onClick={handleContact}>
              Связаться
            </Button>

            {user && user.role === "Client" && (
              <Button
                className={`favorite-button ${
                  isFavorite ? "favorite-active" : ""
                }`}
                onClick={toggleFavorite}
              >
                {isFavorite ? (
                  <>
                    <FaHeart className="me-2" /> В избранном
                  </>
                ) : (
                  <>
                    <FaRegHeart className="me-2" /> В избранное
                  </>
                )}
              </Button>
            )}
          </div>
        </Col>
      </Row>

      <div className={`apartment-description ${isCompleted ? "completed-section" : ""}`}>
        <h3 className="section-title">Описание</h3>
        <p>
          {apartment.description ||
            "В квартире сделан качественный евроремонт, поэтому можно сразу заезжать и жить без дополнительных вложений."}
        </p>
      </div>

      <div className={`map-section ${isCompleted ? "completed-section" : ""}`}>
        <div className="map-header">
          <h3 className="section-title mb-0">Расположение на карте</h3>
          <a
            href={osmUrl}
            target="_blank"
            rel="noreferrer"
            className="open-map-link"
          >
            <FaMapMarkerAlt className="me-2" />
            Открыть в OpenStreetMap
          </a>
        </div>

        {hasCoordinates ? (
          <>
            {mapTilesError && (
              <Alert variant="warning" className="mb-3">
                Не удалось загрузить слой карты. Метка стоит правильно, но фон карты
                не подгрузился. Попробуйте открыть адрес кнопкой выше.
              </Alert>
            )}

            <MapContainer
              center={mapPosition}
              zoom={16}
              scrollWheelZoom={true}
              className="leaflet-map"
              whenReady={(e) => {
                e.target.attributionControl.setPrefix("");
              }}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                eventHandlers={{
                  tileerror: (e) => {
                    console.error("OSM tile load error:", e);
                    setMapTilesError(true);
                  },
                  tileload: () => {
                    setMapTilesError(false);
                  },
                }}
              />

              <Marker position={mapPosition}>
                <Tooltip permanent direction="top" offset={[0, -12]}>
                  {mapLabelText}
                </Tooltip>
                <Popup>{mapLabelText}</Popup>
              </Marker>
            </MapContainer>

            <div
              style={{
                marginTop: "10px",
                color: "#6b7280",
                fontSize: "14px",
              }}
            >
              Координаты: {lat}, {lon}
            </div>
          </>
        ) : (
          <Alert variant="secondary" className="mb-0">
            Координаты для этой квартиры пока не определены. Можно открыть адрес
            в OpenStreetMap по кнопке выше.
          </Alert>
        )}
      </div>

      <div className={`realtor-info ${isCompleted ? "completed-section" : ""}`}>
        <h3 className="section-title">Контактное лицо</h3>

        {ownerLink ? (
          <div className="contact-avito">
            <div className="contact-left">
              <Image
                src={ownerAvatarSrc}
                roundedCircle
                className="contact-avatar"
                alt={ownerName}
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_IMAGE;
                }}
              />

              <div className="contact-meta">
                <Link to={ownerLink} className="contact-name">
                  {ownerName}
                </Link>

                <div className="contact-phone">{ownerPhone}</div>
              </div>
            </div>

            <Button className="contact-avito-btn" onClick={handleContact}>
              Написать
            </Button>
          </div>
        ) : (
          <p>Контактное лицо не указано.</p>
        )}
      </div>

      <style jsx>{`
        .title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 0.5rem;
}

.completed-inline-badge {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 999px;
  background: #6b7280;
  color: white;
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.2px;
  white-space: nowrap;
}

        .image-wrapper {
          position: relative;
          border-radius: 12px;
          overflow: hidden;
        }

        .completed-image-wrapper::after {
          content: "";
          position: absolute;
          inset: 0;
          background: rgba(120, 120, 120, 0.14);
          pointer-events: none;
        }

        .completed-badge-image {
          position: absolute;
          top: 14px;
          left: 14px;
          z-index: 5;
          background: rgba(90, 90, 90, 0.96);
          color: white;
          font-size: 12px;
          font-weight: 700;
          padding: 7px 12px;
          border-radius: 999px;
          letter-spacing: 0.5px;
          pointer-events: none;
        }

        .completed-image {
          filter: grayscale(100%);
          opacity: 0.94;
        }

        .completed-section {
          background-color: #f9fafb !important;
          border: 1px solid #e5e7eb;
        }

        .completed-spec-item {
          background-color: #f3f4f6;
        }

        .completed-text {
          color: #4b5563;
          font-weight: 700;
        }

        .map-section {
          background-color: #ffffff;
          padding: 1.5rem;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
          margin-top: 2rem;
        }

        .map-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1rem;
          flex-wrap: wrap;
          margin-bottom: 1rem;
        }

        .open-map-link {
          display: inline-flex;
          align-items: center;
          padding: 10px 14px;
          border-radius: 10px;
          text-decoration: none;
          background: #f3f4f6;
          color: #111827;
          font-weight: 700;
        }

        .open-map-link:hover {
          background: #e5e7eb;
          color: #111827;
        }

        .leaflet-map {
          width: 100%;
          height: 380px;
          border-radius: 12px;
          overflow: hidden;
          z-index: 1;
        }

        .realtor-info {
          margin-top: 2rem;
          padding: 1.5rem;
          background-color: #f7fafc;
          border-radius: 12px;
        }

        .contact-avito {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          padding: 14px;
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 14px;
        }

        .contact-left {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }

        .contact-avatar {
          width: 52px;
          height: 52px;
          object-fit: cover;
          flex: 0 0 52px;
          border: 2px solid #e5e7eb;
        }

        .contact-meta {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }

        .contact-name {
          font-weight: 700;
          color: #111827;
          text-decoration: none;
          font-size: 1.02rem;
          line-height: 1.1;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 420px;
        }

        .contact-name:hover {
          text-decoration: underline;
        }

        .contact-phone {
          color: #6b7280;
          font-size: 0.95rem;
          line-height: 1.2;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 420px;
        }

        .contact-avito-btn {
          background: #1a73e8;
          border: none;
          border-radius: 12px;
          padding: 10px 16px;
          font-weight: 700;
          min-width: 140px;
          white-space: nowrap;
          box-shadow: 0 8px 18px rgba(26, 115, 232, 0.25);
        }

        .contact-avito-btn:hover {
          background: #155fc0;
        }

        .apartment-image {
          width: 100%;
          max-height: 400px;
          object-fit: cover;
          border-radius: 12px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
          transition: transform 0.3s ease;
        }

        .apartment-image:hover {
          transform: scale(1.02);
        }

        .apartment-title {
          font-size: 1.75rem;
          font-weight: 600;
          color: #2d3748;
          margin-bottom: 0.5rem;
        }

        .apartment-price {
          font-size: 1.5rem;
          font-weight: 700;
          color: #1a73e8;
          margin-bottom: 1rem;
        }

        .apartment-address {
          font-size: 1.1rem;
          color: #4a5568;
          margin-bottom: 1.5rem;
        }

        .apartment-specs {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 1rem;
          margin-bottom: 2rem;
        }

        .spec-item {
          background-color: #f7fafc;
          padding: 0.75rem;
          border-radius: 8px;
          font-size: 0.95rem;
          color: #2d3748;
        }

        .spec-label {
          font-weight: 500;
          color: #718096;
          display: block;
          margin-bottom: 0.25rem;
        }

        .action-buttons {
          display: flex;
          gap: 1rem;
          flex-wrap: wrap;
        }

        .contact-button {
          background-color: rgb(55, 60, 68);
          border: none;
          padding: 0.75rem 1.5rem;
          font-size: 1rem;
          font-weight: 500;
          border-radius: 8px;
          transition: background-color 0.3s ease, transform 0.2s ease;
        }

        .contact-button:hover {
          background-color: rgb(9, 10, 11);
          transform: translateY(-2px);
        }

        .favorite-button {
          background-color: transparent;
          border: 1px solid #e2e8f0;
          padding: 0.75rem 1.5rem;
          font-size: 1rem;
          font-weight: 500;
          border-radius: 8px;
          color: #4a5568;
          display: flex;
          align-items: center;
          transition: all 0.3s ease;
        }

        .favorite-button:hover {
          background-color: rgb(221, 38, 38);
          border-color: #cbd5e0;
          transform: translateY(-2px);
        }

        .favorite-active {
          color: #e53e3e;
          border-color: #feb2b2;
          background-color: #fff5f5;
        }

        .favorite-active:hover {
          background-color: #fed7d7;
        }

        .apartment-description {
          background-color: #ffffff;
          padding: 1.5rem;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
          margin-top: 2rem;
        }

        .section-title {
          font-size: 1.25rem;
          font-weight: 600;
          color: #2d3748;
          margin-bottom: 1rem;
        }

        .apartment-description p {
          font-size: 1rem;
          color: #4a5568;
          line-height: 1.6;
        }

        @media (max-width: 768px) {
          .apartment-title {
            font-size: 1.5rem;
          }

          .apartment-price {
            font-size: 1.25rem;
          }

          .apartment-address {
            font-size: 1rem;
          }

          .apartment-specs {
            grid-template-columns: 1fr;
          }

          .action-buttons {
            flex-direction: column;
            gap: 0.75rem;
          }

          .contact-button,
          .favorite-button {
            width: 100%;
            text-align: center;
            justify-content: center;
          }

          .leaflet-map {
            height: 300px;
          }

          .contact-avito {
            flex-direction: column;
            align-items: stretch;
          }

          .contact-avito-btn {
            width: 100%;
          }

          .contact-name,
          .contact-phone {
            max-width: 100%;
          }

          .completed-top-banner {
            font-size: 0.9rem;
            padding: 12px 14px;
          }
        }
      `}</style>
    </Container>
  );
};

export default ApartmentDetails;