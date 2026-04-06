import React, { useState, useEffect, useContext, useMemo } from "react";
import {
  Image,
  Container,
  Row,
  Col,
  Button,
  Alert,
  Spinner,
  Form,
} from "react-bootstrap";
import { useParams, useNavigate, Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { useChat } from "../context/ChatContext.js";
import {
  FaHeart,
  FaRegHeart,
  FaArrowLeft,
  FaMapMarkerAlt,
  FaChartLine,
  FaLock,
} from "react-icons/fa";
import { toast } from "react-toastify";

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

import {
  API_BASE_URL,
  addApartmentView,
  getApartmentById,
  getApartmentMarketPrice,
  isApartmentFavorite,
  addFavorite,
  removeFavorite,
} from "../services/api";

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
  const [marketPrice, setMarketPrice] = useState(null);

  const [loading, setLoading] = useState(true);
  const [marketLoading, setMarketLoading] = useState(false);

  const [mapTilesError, setMapTilesError] = useState(false);
  const [error, setError] = useState(null);
  const [marketError, setMarketError] = useState(null);
  const [isFavoriteState, setIsFavoriteState] = useState(false);

  const [downPayment, setDownPayment] = useState(0);
  const [downPaymentInput, setDownPaymentInput] = useState("");
  const [loanYears, setLoanYears] = useState(20);
  const [interestRate, setInterestRate] = useState(12);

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
    const loadApartment = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await getApartmentById(id);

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

    loadApartment();
  }, [id]);

  const normalizedHousingType = String(apartment?.housingType || "")
    .toLowerCase()
    .replaceAll(" ", "_");

  const isNonResidential =
    normalizedHousingType.includes("нежил") ||
    normalizedHousingType === "нежилое_помещение";

  useEffect(() => {
    const loadMarketPrice = async () => {
      if (!apartment) return;

      if (isNonResidential) {
        setMarketPrice(null);
        setMarketError(null);
        setMarketLoading(false);
        return;
      }

      try {
        setMarketLoading(true);
        setMarketError(null);

        const response = await getApartmentMarketPrice(id);
        setMarketPrice(response.data || null);
      } catch (err) {
        console.error("Error fetching market price:", err);
        setMarketError("Не удалось загрузить рыночную оценку.");
        setMarketPrice(null);
      } finally {
        setMarketLoading(false);
      }
    };

    loadMarketPrice();
  }, [id, apartment, isNonResidential]);

  useEffect(() => {
    if (!apartment?.price) return;

    const defaultDownPayment = Math.round(Number(apartment.price) * 0.2);
    setDownPayment(defaultDownPayment);
    setDownPaymentInput(String(defaultDownPayment));
  }, [apartment?.price]);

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
    const checkFavoriteStatus = async () => {
      if (!(user && user.role === "Client")) {
        setIsFavoriteState(false);
        return;
      }

      try {
        const response = await isApartmentFavorite(user.id, id);
        setIsFavoriteState(Boolean(response.data));
      } catch (err) {
        console.error("Error checking favorite status:", err);
      }
    };

    checkFavoriteStatus();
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

  const toggleFavoriteHandler = async () => {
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
      if (isFavoriteState) {
        await removeFavorite(user.id, id);
        setIsFavoriteState(false);

        toast.success("Квартира удалена из избранного!", {
          position: "top-right",
        });
      } else {
        await addFavorite(user.id, id);
        setIsFavoriteState(true);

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
    lat >= -90 &&
    lat <= 90 &&
    Number.isFinite(lon) &&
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

  const roundMoney = (value) => {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.round(num / 1000) * 1000;
  };

  const marketMin = roundMoney(marketPrice?.minMarketPrice);
  const marketMax = roundMoney(marketPrice?.maxMarketPrice);
  const currentApartmentPrice = roundMoney(apartment?.price);
  const estimatedMarketPrice = roundMoney(marketPrice?.estimatedMarketPrice);

  const currentPricePerSquareMeter = roundMoney(
    marketPrice?.currentPricePerSquareMeter
  );

  const rangeBaseMin =
    marketMin > 0 && currentApartmentPrice > 0
      ? Math.min(marketMin, currentApartmentPrice)
      : 0;

  const rangeBaseMax =
    marketMax > 0 && currentApartmentPrice > 0
      ? Math.max(marketMax, currentApartmentPrice)
      : 0;

  const calcRangePercent = (value) => {
    if (!rangeBaseMin || !rangeBaseMax || rangeBaseMax <= rangeBaseMin) {
      return 0;
    }

    const raw =
      ((Number(value) - rangeBaseMin) / (rangeBaseMax - rangeBaseMin)) * 100;

    return Math.min(100, Math.max(0, raw));
  };

  const currentPricePercent = calcRangePercent(currentApartmentPrice);
  const estimatedPricePercent = calcRangePercent(estimatedMarketPrice);

  const apartmentPrice = Number(apartment?.price || 0);
  const minDownPayment = Math.round(apartmentPrice * 0.1);

  const clampDownPayment = (value) => {
    if (!apartmentPrice || apartmentPrice <= 0) return 0;

    const numericValue = Number(value || 0);

    if (!Number.isFinite(numericValue)) return minDownPayment;

    return Math.min(
      Math.max(Math.round(numericValue), minDownPayment),
      apartmentPrice
    );
  };

  const safeDownPayment = useMemo(() => {
    if (!apartmentPrice || apartmentPrice <= 0) return 0;
    return clampDownPayment(downPayment);
  }, [downPayment, apartmentPrice, minDownPayment]);

  const handleDownPaymentChange = (e) => {
    const rawValue = e.target.value;

    if (rawValue === "") {
      setDownPaymentInput("");
      return;
    }

    const cleaned = rawValue.replace(/[^\d]/g, "");
    setDownPaymentInput(cleaned);
  };

  const handleDownPaymentBlur = () => {
    const normalizedValue = clampDownPayment(downPaymentInput || 0);
    setDownPayment(normalizedValue);
    setDownPaymentInput(String(normalizedValue));
  };

  const handleDownPaymentSliderChange = (e) => {
    const value = Number(e.target.value);
    setDownPayment(value);
    setDownPaymentInput(String(value));
  };

  const loanAmount = useMemo(() => {
    return Math.max(apartmentPrice - safeDownPayment, 0);
  }, [apartmentPrice, safeDownPayment]);

  const monthlyPayment = useMemo(() => {
    if (loanAmount <= 0) return 0;

    const months = Number(loanYears) * 12;
    const monthlyRate = Number(interestRate) / 100 / 12;

    if (months <= 0) return 0;

    if (monthlyRate === 0) {
      return loanAmount / months;
    }

    const payment =
      loanAmount *
      (monthlyRate * Math.pow(1 + monthlyRate, months)) /
      (Math.pow(1 + monthlyRate, months) - 1);

    return Number.isFinite(payment) ? payment : 0;
  }, [loanAmount, loanYears, interestRate]);

  const marketStatusText =
    marketPrice?.marketStatusLabel &&
    marketPrice.marketStatusLabel !== "Недостаточно данных"
      ? marketPrice.marketStatusLabel
      : null;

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
          <div
            className={`image-wrapper ${
              isCompleted ? "completed-image-wrapper" : ""
            }`}
          >
            <img
              src={
                apartment.photoUrl
                  ? `${API_BASE_URL}${apartment.photoUrl}`
                  : FALLBACK_IMAGE
              }
              alt={apartment.address}
              className={`apartment-image ${
                isCompleted ? "completed-image" : ""
              }`}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_IMAGE;
              }}
            />
            {isCompleted && (
              <div className="completed-badge-image">ЗАВЕРШЕНО</div>
            )}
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
                <span>
                  {String(apartment.housingType || "").replaceAll("_", " ")}
                </span>
              </div>

              <div
                className={`spec-item ${
                  isCompleted ? "completed-spec-item" : ""
                }`}
              >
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
                  isFavoriteState ? "favorite-active" : ""
                }`}
                onClick={toggleFavoriteHandler}
              >
                {isFavoriteState ? (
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

      {!isNonResidential && (
        <div
          className={`market-price-section ${
            isCompleted ? "completed-section" : ""
          }`}
        >
          <div className="market-title-row">
            <h3 className="section-title mb-0">
              <FaChartLine className="me-2" />
              Рыночная цена
            </h3>
          </div>

          {marketLoading ? (
            <div className="market-loading">
              <Spinner animation="border" size="sm" className="me-2" />
              Загрузка рыночной оценки...
            </div>
          ) : marketError ? (
            <Alert variant="warning" className="mb-0">
              {marketError}
            </Alert>
          ) : !marketPrice ? (
            <Alert variant="secondary" className="mb-0">
              Рыночная оценка пока недоступна.
            </Alert>
          ) : (
            <>
              <div className="market-summary-grid">
                <div className="market-summary-card market-main-card">
                  <div className="market-summary-label">Оценка рынка</div>
                  <div className="market-summary-value">
                    {estimatedMarketPrice > 0
                      ? `${estimatedMarketPrice.toLocaleString()} ₽`
                      : "—"}
                  </div>
                </div>

                <div className="market-summary-card">
                  <div className="market-summary-label">Цена квартиры</div>
                  <div className="market-summary-value dark-value">
                    {currentApartmentPrice > 0
                      ? `${currentApartmentPrice.toLocaleString()} ₽`
                      : "—"}
                  </div>
                </div>

                <div className="market-summary-card">
                  <div className="market-summary-label">Цена за м²</div>
                  <div className="market-summary-value">
                    {currentPricePerSquareMeter > 0
                      ? `${currentPricePerSquareMeter.toLocaleString()} ₽`
                      : "—"}
                  </div>
                </div>
              </div>

              {marketStatusText && (
                <div className="market-status-row">
                  <span className="market-status-title">Статус:</span>
                  <span className="market-status-text">{marketStatusText}</span>
                </div>
              )}

              {marketMin > 0 && marketMax > 0 && (
                <div className="market-range-box">
                  <div className="market-range-title">Диапазон рыночной цены</div>

                  <div className="market-range-amounts">
                    <div className="range-amount-box">
                      <span className="range-amount-label">Минимум</span>
                      <span className="range-amount-value">
                        {marketMin.toLocaleString()} ₽
                      </span>
                    </div>

                    <div className="range-amount-box center-box">
                      <span className="range-amount-label">Оценка рынка</span>
                      <span className="range-amount-value highlighted-range-value">
                        {estimatedMarketPrice.toLocaleString()} ₽
                      </span>
                    </div>

                    <div className="range-amount-box align-right-box">
                      <span className="range-amount-label">Максимум</span>
                      <span className="range-amount-value">
                        {marketMax.toLocaleString()} ₽
                      </span>
                    </div>
                  </div>

                  <div className="market-range-track-wrap">
                    <div className="market-range-track">
                      <div
                        className="market-estimated-marker"
                        style={{ left: `${estimatedPricePercent}%` }}
                        title={`Оценка рынка: ${estimatedMarketPrice.toLocaleString()} ₽`}
                      >
                        <span className="marker-bubble marker-blue">
                          Рынок
                        </span>
                      </div>

                      <div
                        className="market-current-marker"
                        style={{ left: `${currentPricePercent}%` }}
                        title={`Цена квартиры: ${currentApartmentPrice.toLocaleString()} ₽`}
                      >
                        <span className="marker-bubble marker-dark">
                          Квартира
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="market-range-footer">
                    <span>{marketMin.toLocaleString()} ₽</span>
                    <span>{marketMax.toLocaleString()} ₽</span>
                  </div>

                  <div className="market-legend">
                    <div className="legend-item">
                      <span className="legend-dot legend-blue" />
                      Оценка рынка
                    </div>
                    <div className="legend-item">
                      <span className="legend-dot legend-dark" />
                      Цена квартиры
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {!isNonResidential && (
        <div
          className={`mortgage-section ${
            isCompleted ? "completed-section" : ""
          }`}
        >
          <div className="mortgage-title-row">
            <h3 className="section-title mb-0">Ипотечный калькулятор</h3>
          </div>

          <div className="mortgage-grid">
            <div className="mortgage-card">
              <label className="mortgage-label">
                <FaLock className="me-2" />
                Стоимость квартиры
              </label>
              <Form.Control
                type="text"
                value={`${apartmentPrice.toLocaleString()} ₽`}
                readOnly
                disabled
                className="mortgage-input locked-input"
              />
            </div>

            <div className="mortgage-card">
              <label className="mortgage-label">Первоначальный взнос</label>
              <Form.Control
                type="text"
                inputMode="numeric"
                value={downPaymentInput}
                onChange={handleDownPaymentChange}
                onBlur={handleDownPaymentBlur}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.currentTarget.blur();
                  }
                }}
                className="mortgage-input"
                placeholder={`Минимум ${minDownPayment.toLocaleString()} ₽`}
              />

              <Form.Range
                min={minDownPayment}
                max={apartmentPrice || minDownPayment}
                step={10000}
                value={safeDownPayment}
                onChange={handleDownPaymentSliderChange}
                className="mt-3"
              />

              <div className="mortgage-help">
                Не менее 10% от стоимости
              </div>
            </div>

            <div className="mortgage-card">
              <label className="mortgage-label">Срок кредита</label>
              <Form.Control
                type="number"
                min={1}
                max={30}
                value={loanYears}
                onChange={(e) => {
                  const value = Number(e.target.value || 1);
                  setLoanYears(Math.min(Math.max(value, 1), 30));
                }}
                className="mortgage-input"
              />

              <Form.Range
                min={1}
                max={30}
                step={1}
                value={loanYears}
                onChange={(e) => setLoanYears(Number(e.target.value))}
                className="mt-3"
              />

              <div className="mortgage-help">{loanYears} лет</div>
            </div>

            <div className="mortgage-card">
              <label className="mortgage-label">Процентная ставка</label>
              <Form.Control
                type="number"
                min={2}
                max={30}
                step={0.1}
                value={interestRate}
                onChange={(e) => {
                  const value = Number(e.target.value || 2);
                  setInterestRate(Math.min(Math.max(value, 2), 30));
                }}
                className="mortgage-input"
              />

              <Form.Range
                min={2}
                max={30}
                step={0.1}
                value={interestRate}
                onChange={(e) => setInterestRate(Number(e.target.value))}
                className="mt-3"
              />

              <div className="mortgage-help">{interestRate}% годовых</div>
            </div>
          </div>

          <div className="mortgage-result-card">
            <div className="mortgage-result-label">Ежемесячный платёж</div>
            <div className="mortgage-result-value">
              {monthlyPayment.toLocaleString(undefined, {
                maximumFractionDigits: 0,
              })}{" "}
              ₽
            </div>
            <div className="mortgage-result-note">
              Расчёт носит информационный характер и не является офертой.
            </div>
          </div>
        </div>
      )}

      <div
        className={`apartment-description ${
          isCompleted ? "completed-section" : ""
        }`}
      >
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
                Не удалось загрузить слой карты. Метка стоит правильно, но фон
                карты не подгрузился. Попробуйте открыть адрес кнопкой выше.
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
                  tileerror: () => {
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

      <div
        className={`realtor-info ${isCompleted ? "completed-section" : ""}`}
      >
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

      <style>{`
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

        .market-price-section {
          background-color: #ffffff;
          padding: 1.5rem;
          border-radius: 16px;
          box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);
          margin-top: 2rem;
        }

        .market-title-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1rem;
          flex-wrap: wrap;
          margin-bottom: 1rem;
        }

        .market-loading {
          display: flex;
          align-items: center;
          color: #6b7280;
          font-size: 0.98rem;
        }

        .market-summary-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 14px;
        }

        .market-summary-card {
          background: #f8fafc;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          padding: 16px;
        }

        .market-main-card {
          background: linear-gradient(180deg, #f8fbff 0%, #eef6ff 100%);
          border: 1px solid #cfe0ff;
        }

        .market-summary-label {
          font-size: 0.92rem;
          color: #6b7280;
          margin-bottom: 6px;
        }

        .market-summary-value {
          font-size: 1.35rem;
          font-weight: 800;
          color: #2563eb;
          line-height: 1.25;
        }

        .dark-value {
          color: #111827;
        }

        .market-status-row {
          margin-top: 14px;
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          align-items: center;
        }

        .market-status-title {
          color: #6b7280;
          font-size: 0.95rem;
        }

        .market-status-text {
          display: inline-flex;
          align-items: center;
          padding: 6px 12px;
          border-radius: 999px;
          background: #eef2ff;
          color: #3730a3;
          font-size: 0.92rem;
          font-weight: 700;
        }

        .market-range-box {
          margin-top: 18px;
          background: #f8fafc;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          padding: 16px;
        }

        .market-range-title {
          font-size: 1rem;
          font-weight: 700;
          color: #111827;
          margin-bottom: 14px;
        }

        .market-range-amounts {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 12px;
          margin-bottom: 14px;
        }

        .range-amount-box {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .center-box {
          align-items: center;
          text-align: center;
        }

        .align-right-box {
          align-items: flex-end;
          text-align: right;
        }

        .range-amount-label {
          font-size: 0.84rem;
          color: #6b7280;
        }

        .range-amount-value {
          font-size: 1rem;
          font-weight: 700;
          color: #111827;
        }

        .highlighted-range-value {
          color: #2563eb;
        }

        .market-range-track-wrap {
          padding-top: 24px;
        }

        .market-range-track {
          position: relative;
          height: 16px;
          border-radius: 999px;
          background: linear-gradient(
            90deg,
            #22c55e 0%,
            #84cc16 25%,
            #facc15 50%,
            #fb923c 75%,
            #ef4444 100%
          );
        }

        .market-estimated-marker,
        .market-current-marker {
          position: absolute;
          top: 50%;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          transform: translate(-50%, -50%);
          border: 3px solid #fff;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
        }

        .market-estimated-marker {
          background: #2563eb;
          z-index: 2;
        }

        .market-current-marker {
          background: #111827;
          z-index: 3;
        }

        .marker-bubble {
          position: absolute;
          left: 50%;
          bottom: 24px;
          transform: translateX(-50%);
          white-space: nowrap;
          font-size: 12px;
          font-weight: 700;
          padding: 5px 10px;
          border-radius: 999px;
          color: #fff;
          box-shadow: 0 4px 10px rgba(0, 0, 0, 0.12);
        }

        .marker-blue {
          background: #2563eb;
        }

        .marker-dark {
          background: #111827;
        }

        .market-range-footer {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          margin-top: 12px;
          font-size: 0.9rem;
          color: #6b7280;
        }

        .market-legend {
          display: flex;
          gap: 16px;
          flex-wrap: wrap;
          margin-top: 14px;
        }

        .legend-item {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 0.92rem;
          color: #4b5563;
        }

        .legend-dot {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          display: inline-block;
        }

        .legend-blue {
          background: #2563eb;
        }

        .legend-dark {
          background: #111827;
        }

        .mortgage-section {
          background-color: #ffffff;
          padding: 1.5rem;
          border-radius: 16px;
          box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06);
          margin-top: 2rem;
        }

        .mortgage-title-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1rem;
          flex-wrap: wrap;
          margin-bottom: 1rem;
        }

        .mortgage-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
          gap: 14px;
        }

        .mortgage-card {
          background: #f8fafc;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          padding: 16px;
        }

        .mortgage-label {
          display: block;
          font-size: 0.95rem;
          font-weight: 600;
          color: #374151;
          margin-bottom: 10px;
        }

        .mortgage-input {
          border-radius: 10px;
          border: 1px solid #d1d5db;
          min-height: 44px;
        }

        .locked-input {
          background-color: #eef2f7 !important;
          color: #4b5563 !important;
          font-weight: 600;
        }

        .mortgage-help {
          margin-top: 8px;
          font-size: 0.9rem;
          color: #6b7280;
          line-height: 1.45;
        }

        .mortgage-result-card {
          margin-top: 16px;
          background: linear-gradient(180deg, #f8fbff 0%, #eef6ff 100%);
          border: 1px solid #cfe0ff;
          border-radius: 16px;
          padding: 18px;
        }

        .mortgage-result-label {
          font-size: 0.95rem;
          color: #6b7280;
          margin-bottom: 8px;
        }

        .mortgage-result-value {
          font-size: 1.85rem;
          font-weight: 800;
          color: #1d4ed8;
          line-height: 1.2;
        }

        .mortgage-result-note {
          margin-top: 10px;
          color: #6b7280;
          font-size: 0.92rem;
          line-height: 1.5;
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
          color: #fff;
        }

        .favorite-active {
          color: #e53e3e;
          border-color: #feb2b2;
          background-color: #fff5f5;
        }

        .favorite-active:hover {
          background-color: #fed7d7;
          color: #b91c1c;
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

          .market-summary-grid,
          .mortgage-grid,
          .market-range-amounts {
            grid-template-columns: 1fr;
          }

          .center-box,
          .align-right-box {
            align-items: flex-start;
            text-align: left;
          }

          .market-range-track-wrap {
            padding-top: 56px;
          }

          .marker-bubble {
            bottom: 26px;
            font-size: 11px;
            padding: 4px 8px;
          }

          .market-range-footer {
            font-size: 0.84rem;
          }
        }
      `}</style>
    </Container>
  );
};

export default ApartmentDetails;