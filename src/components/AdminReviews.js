import React, { useContext, useEffect, useMemo, useState } from "react";
import { Container, Row, Col, Button, Table, Alert, Modal, Form, Badge, Spinner } from "react-bootstrap";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { FaHome, FaCheck, FaTimes, FaSyncAlt } from "react-icons/fa";

import { AuthContext } from "../context/AuthContext";
import { adminApproveReview, adminGetReviews, adminRejectReview } from "../services/api";

const toPublicType = (t) => {
  // приходит "Client" | "Realtor" (как у тебя в AdminReviewDto)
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

const AdminReviews = () => {
  const { user, logout } = useContext(AuthContext);

  const [status, setStatus] = useState("pending"); // pending | approved | rejected
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // reject modal
  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [selectedReview, setSelectedReview] = useState(null);
  const [acting, setActing] = useState(false);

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
        setError(e?.response?.data?.message || e?.response?.data || e?.message || "Не удалось загрузить отзывы");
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

  const approve = async (rv) => {
    if (!rv?.id) return;
    setActing(true);
    try {
      await adminApproveReview(rv.id);
      toast.success("Отзыв одобрен ✅", { position: "top-right" });

      // убираем из списка, если мы в pending
      if (status === "pending") {
        setItems((prev) => prev.filter((x) => x.id !== rv.id));
      } else {
        await load();
      }
    } catch (e) {
      console.error("approve error:", e);
      toast.error(String(e?.response?.data || e?.message || "Ошибка approve"), { position: "top-right" });
    } finally {
      setActing(false);
    }
  };

  const reject = async () => {
    if (!selectedReview?.id) return;

    setActing(true);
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
      toast.error(String(e?.response?.data || e?.message || "Ошибка reject"), { position: "top-right" });
    } finally {
      setActing(false);
    }
  };

  if (!canUse) {
    return (
      <Container className="my-5">
        <Alert variant="danger">Эта страница доступна только для администраторов.</Alert>
      </Container>
    );
  }

  return (
    <Container className="my-5">
      <Row className="align-items-center mb-3">
        <Col>
          <h1 style={{ fontSize: "2rem", fontWeight: 800, color: "#111827", margin: 0 }}>
            Модерация отзывов
          </h1>
        </Col>
        <Col className="d-flex justify-content-end gap-2">
          <Button
            variant="outline-secondary"
            onClick={load}
            style={{ borderRadius: 16 }}
            disabled={loading}
            title="Обновить"
          >
            <FaSyncAlt className="me-1" /> Обновить
          </Button>

          <Link to="/">
            <Button variant="outline-secondary" style={{ borderRadius: 16 }}>
              <FaHome className="me-1" /> На главную
            </Button>
          </Link>
        </Col>
      </Row>

      <Row className="g-3 mb-3">
        <Col md={6}>
          <Form.Label style={{ fontWeight: 700 }}>Статус</Form.Label>
          <Form.Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="pending">Pending (на проверке)</option>
            <option value="approved">Approved (одобренные)</option>
            <option value="rejected">Rejected (отклонённые)</option>
          </Form.Select>
        </Col>

        <Col md={6} className="d-flex align-items-end">
          <div style={{ color: "#6b7280" }}>
            Найдено: <strong>{items.length}</strong>
          </div>
        </Col>
      </Row>

      {loading && (
        <div className="d-flex align-items-center gap-2" style={{ color: "#6b7280" }}>
          <Spinner size="sm" /> Загрузка...
        </div>
      )}

      {error && <Alert variant="danger" className="mt-3">{error}</Alert>}

      {!loading && !error && (
        <>
          {items.length === 0 ? (
            <Alert variant="light" className="mt-3" style={{ border: "1px solid #e5e7eb" }}>
              Ничего нет по статусу <strong>{status}</strong>.
            </Alert>
          ) : (
            <Table striped bordered hover responsive className="mt-3" style={{ background: "#fff" }}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Target</th>
                  <th>Author</th>
                  <th>Rating</th>
                  <th>Comment</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th style={{ width: 220 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((rv, idx) => {
                  const targetType = toPublicType(rv.targetUserType);
                  const targetLink = targetType ? `/public/${targetType}/${rv.targetUserId}` : null;

                  const authorType = toPublicType(rv.authorUserType);
                  const authorLink = authorType ? `/public/${authorType}/${rv.authorUserId}` : null;

                  return (
                    <tr key={rv.id}>
                      <td>{idx + 1}</td>

                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                          <div>
                            <Badge bg="dark" pill>{rv.targetUserType}</Badge>{" "}
                            ID: <strong>{rv.targetUserId}</strong>
                          </div>
                          {targetLink && (
                            <Link to={targetLink} style={{ textDecoration: "none" }}>
                              Открыть профиль →
                            </Link>
                          )}
                        </div>
                      </td>

                      <td>
  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    <div>
      <Badge bg="secondary" pill>{rv.authorUserType}</Badge>{" "}
      ID: <strong>{rv.authorUserId}</strong>
    </div>

    {authorLink && (
      <Link to={authorLink} style={{ textDecoration: "none" }}>
        Открыть профиль →
      </Link>
    )}
  </div>
</td>

                      <td style={{ fontWeight: 800 }}>{rv.rating}/5</td>

                      <td style={{ maxWidth: 420, whiteSpace: "pre-wrap" }}>
                        {rv.comment || <span style={{ color: "#6b7280" }}>—</span>}
                      </td>

                      <td>
                        <Badge
                          bg={
                            String(rv.status || "").toLowerCase() === "approved"
                              ? "success"
                              : String(rv.status || "").toLowerCase() === "rejected"
                              ? "danger"
                              : "warning"
                          }
                        >
                          {rv.status}
                        </Badge>
                      </td>

                      <td>{formatDate(rv.createdAtUtc)}</td>

                      <td>
                        {status === "pending" ? (
                          <div className="d-flex gap-2 flex-wrap">
                            <Button
                              variant="success"
                              size="sm"
                              style={{ borderRadius: 14 }}
                              onClick={() => approve(rv)}
                              disabled={acting}
                            >
                              <FaCheck className="me-1" /> Approve
                            </Button>

                            <Button
                              variant="danger"
                              size="sm"
                              style={{ borderRadius: 14 }}
                              onClick={() => openRejectModal(rv)}
                              disabled={acting}
                            >
                              <FaTimes className="me-1" /> Reject
                            </Button>
                          </div>
                        ) : (
                          <span style={{ color: "#6b7280" }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </>
      )}

      {/* Reject modal */}
      <Modal show={showReject} onHide={closeRejectModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>Отклонить отзыв</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div style={{ marginBottom: 10, color: "#6b7280" }}>
            Отзыв ID: <strong>{selectedReview?.id}</strong>, рейтинг:{" "}
            <strong>{selectedReview?.rating}/5</strong>
          </div>

          <Form.Group>
            <Form.Label>Причина (необязательно)</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Например: Спам / оскорбления / не по теме"
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={closeRejectModal} disabled={acting}>
            Отмена
          </Button>
          <Button variant="danger" onClick={reject} disabled={acting}>
            {acting ? "Отклоняем..." : "Отклонить"}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default AdminReviews;