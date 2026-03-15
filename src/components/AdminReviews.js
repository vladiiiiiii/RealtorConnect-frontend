import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  Container,
  Row,
  Col,
  Button,
  Alert,
  Modal,
  Form,
  Badge,
  Spinner,
  Card,
} from "react-bootstrap";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FaHome,
  FaCheck,
  FaTimes,
  FaSyncAlt,
  FaStar,
  FaTrash,
  FaCommentDots,
  FaUser,
  FaBuilding,
} from "react-icons/fa";

import { AuthContext } from "../context/AuthContext";
import {
  adminApproveReview,
  adminGetReviews,
  adminRejectReview,
  adminDeleteReview,
} from "../services/api";

const toPublicType = (t) => {
  const s = String(t || "").toLowerCase();
  if (s === "client") return "client";
  if (s === "realtor") return "realtor";
  return "";
};

const formatDate = (utc) => {
  if (!utc) return "—";
  try {
    return new Date(utc).toLocaleString();
  } catch {
    return "—";
  }
};

const getDealStatusLabel = (value) => {
  const v = String(value || "").trim();

  switch (v) {
    case "dealCompleted":
      return "Сделка состоялась";
    case "showingHeld":
      return "Был показ";
    case "noAnswer":
      return "Не отвечает на звонки";
    case "dealFailed":
      return "Сделка не состоялась";
    default:
      return "Статус не указан";
  }
};

const getStatusLabel = (value) => {
  const s = String(value || "").toLowerCase();

  switch (s) {
    case "pending":
      return "На проверке";
    case "approved":
      return "Одобрен";
    case "rejected":
      return "Отклонён";
    default:
      return value || "Неизвестно";
  }
};

const getStatusVariant = (value) => {
  const s = String(value || "").toLowerCase();

  switch (s) {
    case "approved":
      return "success";
    case "rejected":
      return "danger";
    default:
      return "warning";
  }
};

const Stars = ({ value = 0, size = 14 }) => {
  const safe = Math.max(0, Math.min(5, Number(value || 0)));
  const active = Math.round(safe);

  return (
    <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <FaStar
          key={i}
          size={size}
          style={{
            color: i < active ? "#f59e0b" : "#cbd5e1",
            opacity: i < active ? 1 : 0.5,
          }}
        />
      ))}
    </span>
  );
};

const InfoBox = ({ title, children, icon = null }) => {
  return (
    <div
      style={{
        border: "1px solid #e5e7eb",
        borderRadius: 16,
        padding: 14,
        height: "100%",
        background: "#ffffff",
        boxShadow: "0 2px 8px rgba(15, 23, 42, 0.04)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          color: "#6b7280",
          fontSize: 13,
          marginBottom: 8,
          fontWeight: 700,
        }}
      >
        {icon}
        <span>{title}</span>
      </div>
      <div style={{ color: "#111827" }}>{children}</div>
    </div>
  );
};

const AdminReviews = () => {
  const { user, logout } = useContext(AuthContext);

  const [status, setStatus] = useState("pending");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [selectedReview, setSelectedReview] = useState(null);

  const [showDelete, setShowDelete] = useState(false);
  const [reviewToDelete, setReviewToDelete] = useState(null);

  const [actingId, setActingId] = useState(null);
  const [actingType, setActingType] = useState("");

  const canUse = useMemo(() => user && user.role === "Admin", [user]);

  const load = async () => {
    if (!canUse) return;

    setLoading(true);
    setError("");

    try {
      const res = await adminGetReviews(status);
      const list = res.data?.$values || res.data || [];
      setItems(Array.isArray(list) ? list : []);
    } catch (e) {
      console.error("adminGetReviews error:", e);

      if (e?.response?.status === 401) {
        toast.error("Сессия истекла. Войдите снова.", { position: "top-right" });
        logout?.();
        setError("Сессия истекла. Войдите снова.");
      } else {
        setError(
          e?.response?.data?.message ||
            e?.response?.data ||
            e?.message ||
            "Не удалось загрузить отзывы"
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canUse) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUse, status]);

  const openRejectModal = (rv) => {
    setSelectedReview(rv);
    setRejectReason("");
    setShowReject(true);
  };

  const closeRejectModal = () => {
    setShowReject(false);
    setSelectedReview(null);
    setRejectReason("");
  };

  const openDeleteModal = (rv) => {
    setReviewToDelete(rv);
    setShowDelete(true);
  };

  const closeDeleteModal = () => {
    setReviewToDelete(null);
    setShowDelete(false);
  };

  const approve = async (rv) => {
    if (!rv?.id) return;

    setActingId(rv.id);
    setActingType("approve");

    try {
      await adminApproveReview(rv.id);
      toast.success("Отзыв одобрен ✅", { position: "top-right" });

      if (status === "pending") {
        setItems((prev) => prev.filter((x) => x.id !== rv.id));
      } else {
        await load();
      }
    } catch (e) {
      console.error("approve error:", e);
      toast.error(
        String(e?.response?.data || e?.message || "Ошибка при одобрении"),
        { position: "top-right" }
      );
    } finally {
      setActingId(null);
      setActingType("");
    }
  };

  const reject = async () => {
    if (!selectedReview?.id) return;

    setActingId(selectedReview.id);
    setActingType("reject");

    try {
      await adminRejectReview(selectedReview.id, rejectReason?.trim());
      toast.success("Отзыв отклонён ❌", { position: "top-right" });

      closeRejectModal();

      if (status === "pending") {
        setItems((prev) => prev.filter((x) => x.id !== selectedReview.id));
      } else {
        await load();
      }
    } catch (e) {
      console.error("reject error:", e);
      toast.error(
        String(e?.response?.data || e?.message || "Ошибка при отклонении"),
        { position: "top-right" }
      );
    } finally {
      setActingId(null);
      setActingType("");
    }
  };

  const removeReview = async () => {
    if (!reviewToDelete?.id) return;

    setActingId(reviewToDelete.id);
    setActingType("delete");

    try {
      await adminDeleteReview(reviewToDelete.id);
      toast.success("Отзыв удалён 🗑️", { position: "top-right" });

      setItems((prev) => prev.filter((x) => x.id !== reviewToDelete.id));
      closeDeleteModal();
    } catch (e) {
      console.error("delete review error:", e);
      toast.error(
        String(e?.response?.data || e?.message || "Ошибка при удалении"),
        { position: "top-right" }
      );
    } finally {
      setActingId(null);
      setActingType("");
    }
  };

  if (!canUse) {
    return (
      <Container className="my-5">
        <Alert variant="danger">
          Эта страница доступна только для администраторов.
        </Alert>
      </Container>
    );
  }

  return (
    <Container className="my-5">
      <div
        style={{
          background: "linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)",
          border: "1px solid #e5e7eb",
          borderRadius: 24,
          padding: "24px 24px 18px 24px",
          marginBottom: 24,
          boxShadow: "0 10px 30px rgba(15, 23, 42, 0.05)",
        }}
      >
        <Row className="align-items-center g-3">
          <Col lg={7}>
            <h1
              style={{
                fontSize: "2rem",
                fontWeight: 800,
                color: "#111827",
                marginBottom: 8,
              }}
            >
              Модерация отзывов
            </h1>
            <div style={{ color: "#6b7280", fontSize: 15 }}>
              Здесь администратор может просматривать, одобрять, отклонять и удалять отзывы
              для любого статуса.
            </div>
          </Col>

          <Col lg={5}>
            <div className="d-flex justify-content-lg-end flex-wrap gap-2">
              <Button
                variant="outline-secondary"
                onClick={load}
                disabled={loading}
                style={{ borderRadius: 14, fontWeight: 600 }}
              >
                <FaSyncAlt className="me-2" />
                Обновить
              </Button>

              <Link to="/" style={{ textDecoration: "none" }}>
                <Button
                  variant="outline-dark"
                  style={{ borderRadius: 14, fontWeight: 600 }}
                >
                  <FaHome className="me-2" />
                  На главную
                </Button>
              </Link>
            </div>
          </Col>
        </Row>
      </div>

      <Card
        style={{
          borderRadius: 20,
          border: "1px solid #e5e7eb",
          boxShadow: "0 6px 20px rgba(15, 23, 42, 0.04)",
          marginBottom: 20,
        }}
      >
        <Card.Body>
          <Row className="g-3 align-items-end">
            <Col md={6} lg={4}>
              <Form.Label style={{ fontWeight: 700, color: "#111827" }}>
                Фильтр по статусу
              </Form.Label>
              <Form.Select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                style={{ borderRadius: 14, padding: "10px 14px" }}
              >
                <option value="pending">Pending — на проверке</option>
                <option value="approved">Approved — одобренные</option>
                <option value="rejected">Rejected — отклонённые</option>
              </Form.Select>
            </Col>

            <Col md={6} lg={4}>
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e5e7eb",
                  borderRadius: 16,
                  padding: "12px 16px",
                  color: "#374151",
                  fontWeight: 600,
                }}
              >
                Найдено отзывов: <span style={{ color: "#111827" }}>{items.length}</span>
              </div>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {loading && (
        <div
          className="d-flex align-items-center gap-2"
          style={{
            color: "#6b7280",
            background: "#fff",
            border: "1px solid #e5e7eb",
            padding: 16,
            borderRadius: 16,
          }}
        >
          <Spinner size="sm" />
          Загрузка отзывов...
        </div>
      )}

      {error && (
        <Alert variant="danger" className="mt-3" style={{ borderRadius: 16 }}>
          {error}
        </Alert>
      )}

      {!loading && !error && (
        <>
          {items.length === 0 ? (
            <Alert
              variant="light"
              className="mt-3"
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: 16,
                background: "#ffffff",
              }}
            >
              По статусу <strong>{status}</strong> отзывов нет.
            </Alert>
          ) : (
            <div className="d-flex flex-column gap-4">
              {items.map((rv, idx) => {
                const targetType = toPublicType(rv.targetUserType);
                const targetLink = targetType
                  ? `/public/${targetType}/${rv.targetUserId}`
                  : null;

                const authorType = toPublicType(rv.authorUserType);
                const authorLink = authorType
                  ? `/public/${authorType}/${rv.authorUserId}`
                  : null;

                const normalizedStatus = String(rv.status || "").toLowerCase();
                const isWorking = actingId === rv.id;

                return (
                  <Card
                    key={rv.id}
                    style={{
                      borderRadius: 22,
                      border: "1px solid #e5e7eb",
                      boxShadow: "0 8px 24px rgba(15, 23, 42, 0.06)",
                      overflow: "hidden",
                    }}
                  >
                    <Card.Body style={{ padding: 20 }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                          flexWrap: "wrap",
                          marginBottom: 18,
                          alignItems: "center",
                        }}
                      >
                        <div>
                          <div
                            style={{
                              fontWeight: 800,
                              fontSize: 20,
                              color: "#111827",
                              marginBottom: 4,
                            }}
                          >
                            Отзыв #{idx + 1}
                          </div>
                          <div style={{ color: "#6b7280", fontSize: 14 }}>
                            ID: <strong>{rv.id}</strong> • Создан:{" "}
                            <strong>{formatDate(rv.createdAtUtc)}</strong>
                          </div>
                        </div>

                        <Badge
                          bg={getStatusVariant(normalizedStatus)}
                          style={{
                            padding: "10px 14px",
                            borderRadius: 999,
                            fontSize: 13,
                          }}
                        >
                          {getStatusLabel(rv.status)}
                        </Badge>
                      </div>

                      <Row className="g-3">
                        <Col md={6}>
                          <InfoBox title="Кому оставлен отзыв" icon={<FaUser />}>
                            <div style={{ marginBottom: 8 }}>
                              <Badge bg="dark" pill>
                                {rv.targetUserType}
                              </Badge>{" "}
                              ID: <strong>{rv.targetUserId}</strong>
                            </div>

                            {targetLink ? (
                              <Link to={targetLink} style={{ textDecoration: "none", fontWeight: 600 }}>
                                Открыть профиль →
                              </Link>
                            ) : (
                              <span style={{ color: "#6b7280" }}>Ссылка недоступна</span>
                            )}
                          </InfoBox>
                        </Col>

                        <Col md={6}>
                          <InfoBox title="Кто оставил отзыв" icon={<FaCommentDots />}>
                            <div style={{ marginBottom: 8 }}>
                              <Badge bg="secondary" pill>
                                {rv.authorUserType}
                              </Badge>{" "}
                              ID: <strong>{rv.authorUserId}</strong>
                            </div>

                            {authorLink ? (
                              <Link to={authorLink} style={{ textDecoration: "none", fontWeight: 600 }}>
                                Открыть профиль →
                              </Link>
                            ) : (
                              <span style={{ color: "#6b7280" }}>Ссылка недоступна</span>
                            )}
                          </InfoBox>
                        </Col>

                        <Col md={4}>
                          <InfoBox title="Рейтинг" icon={<FaStar />}>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <Stars value={rv.rating} size={16} />
                              <div style={{ fontWeight: 800, fontSize: 16 }}>
                                {rv.rating}/5
                              </div>
                            </div>
                          </InfoBox>
                        </Col>

                        <Col md={4}>
                          <InfoBox title="Статус сделки" icon={<FaCheck />}>
                            <div style={{ fontWeight: 700 }}>
                              {getDealStatusLabel(rv.dealStatus)}
                            </div>
                          </InfoBox>
                        </Col>

                        <Col md={4}>
                          <InfoBox title="Квартира" icon={<FaBuilding />}>
                            <div style={{ fontWeight: 700 }}>
                              {rv.apartmentAddress ||
                                (rv.apartmentId ? `ID: ${rv.apartmentId}` : "Не указана")}
                            </div>
                          </InfoBox>
                        </Col>

                        <Col md={12}>
                          <InfoBox title="Комментарий" icon={<FaCommentDots />}>
                            <div
                              style={{
                                whiteSpace: "pre-wrap",
                                color: "#111827",
                                lineHeight: 1.55,
                              }}
                            >
                              {rv.comment || (
                                <span style={{ color: "#6b7280" }}>Комментарий отсутствует</span>
                              )}
                            </div>
                          </InfoBox>
                        </Col>

                        <Col md={12}>
                          <div className="d-flex flex-wrap gap-2 mt-2">
                            {status === "pending" && (
                              <>
                                <Button
                                  variant="success"
                                  style={{ borderRadius: 14, fontWeight: 600 }}
                                  onClick={() => approve(rv)}
                                  disabled={isWorking}
                                >
                                  {isWorking && actingType === "approve" ? (
                                    <>
                                      <Spinner size="sm" className="me-2" />
                                      Одобряем...
                                    </>
                                  ) : (
                                    <>
                                      <FaCheck className="me-2" />
                                      Одобрить
                                    </>
                                  )}
                                </Button>

                                <Button
                                  variant="warning"
                                  style={{
                                    borderRadius: 14,
                                    fontWeight: 600,
                                    color: "#111827",
                                  }}
                                  onClick={() => openRejectModal(rv)}
                                  disabled={isWorking}
                                >
                                  <FaTimes className="me-2" />
                                  Отклонить
                                </Button>
                              </>
                            )}

                            <Button
                              variant="outline-danger"
                              style={{ borderRadius: 14, fontWeight: 600 }}
                              onClick={() => openDeleteModal(rv)}
                              disabled={isWorking}
                            >
                              {isWorking && actingType === "delete" ? (
                                <>
                                  <Spinner size="sm" className="me-2" />
                                  Удаляем...
                                </>
                              ) : (
                                <>
                                  <FaTrash className="me-2" />
                                  Удалить отзыв
                                </>
                              )}
                            </Button>
                          </div>
                        </Col>
                      </Row>
                    </Card.Body>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      <Modal show={showReject} onHide={closeRejectModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>Отклонить отзыв</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <div style={{ marginBottom: 10, color: "#6b7280" }}>
            Отзыв ID: <strong>{selectedReview?.id}</strong>, рейтинг:{" "}
            <strong>{selectedReview?.rating}/5</strong>
          </div>

          <div style={{ marginBottom: 12, fontSize: 14, color: "#374151" }}>
            <div>
              <strong>Статус сделки:</strong> {getDealStatusLabel(selectedReview?.dealStatus)}
            </div>
            <div>
              <strong>Квартира:</strong>{" "}
              {selectedReview?.apartmentAddress ||
                (selectedReview?.apartmentId
                  ? `ID: ${selectedReview.apartmentId}`
                  : "Не указана")}
            </div>
          </div>

          <Form.Group>
            <Form.Label>Причина отклонения (необязательно)</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Например: спам, оскорбления, не по теме"
              style={{ borderRadius: 12 }}
            />
          </Form.Group>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="secondary" onClick={closeRejectModal}>
            Отмена
          </Button>
          <Button
            variant="danger"
            onClick={reject}
            disabled={actingId === selectedReview?.id && actingType === "reject"}
          >
            {actingId === selectedReview?.id && actingType === "reject" ? (
              <>
                <Spinner size="sm" className="me-2" />
                Отклоняем...
              </>
            ) : (
              "Отклонить"
            )}
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showDelete} onHide={closeDeleteModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>Удалить отзыв</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <div style={{ color: "#111827", marginBottom: 10 }}>
            Вы действительно хотите удалить этот отзыв?
          </div>

          <div
            style={{
              background: "#f9fafb",
              border: "1px solid #e5e7eb",
              borderRadius: 14,
              padding: 14,
              color: "#374151",
            }}
          >
            <div>
              <strong>ID:</strong> {reviewToDelete?.id}
            </div>
            <div>
              <strong>Статус:</strong> {getStatusLabel(reviewToDelete?.status)}
            </div>
            <div>
              <strong>Рейтинг:</strong> {reviewToDelete?.rating}/5
            </div>
            <div>
              <strong>Комментарий:</strong>{" "}
              {reviewToDelete?.comment || "Комментарий отсутствует"}
            </div>
          </div>

          <div style={{ marginTop: 12, color: "#b91c1c", fontSize: 14, fontWeight: 600 }}>
            Это действие нельзя отменить.
          </div>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="secondary" onClick={closeDeleteModal}>
            Отмена
          </Button>
          <Button
            variant="danger"
            onClick={removeReview}
            disabled={actingId === reviewToDelete?.id && actingType === "delete"}
          >
            {actingId === reviewToDelete?.id && actingType === "delete" ? (
              <>
                <Spinner size="sm" className="me-2" />
                Удаляем...
              </>
            ) : (
              <>
                <FaTrash className="me-2" />
                Удалить
              </>
            )}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default AdminReviews;